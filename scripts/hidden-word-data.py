"""Builds app/edg33m5bmpd2/_lib/vectors.json, the similarity dictionary of the hidden word game.

  pip install numpy wordfreq nltk
  python scripts/hidden-word-data.py numberbatch-en-19.08.txt.gz <nltk_data folder with corpora/wordnet.zip>

Source: ConceptNet Numberbatch 19.08 (CC BY-SA 4.0), https://github.com/commonsense/conceptnet-numberbatch
Common English base words come first. Names ("seoul") and two-word terms ("new_york") follow: they can be
used as hints but are not counted in the ranking. Each entry is a unit vector stored as signed bytes.
"""
import base64, gzip, json, re, sys
from pathlib import Path
import nltk
import numpy as np
from wordfreq import top_n_list, zipf_frequency

COMMON, NAMES, PHRASES, DIMS = 9000, 8000, 4000, 128
source, nltk_data = sys.argv[1:3]
nltk.data.path.insert(0, nltk_data)
from nltk.corpus import wordnet as wn

here = Path(__file__).resolve().parent.parent / 'app/edg33m5bmpd2/_lib'
raw = (here / 'words.ts').read_text('utf8')
must = re.findall(r'\b([a-z]+):[가-힣]+', raw) + ['sea', 'travel', 'school']
FAMOUS = '''tesla hyundai kia samsung lg iphone galaxy youtube netflix instagram tiktok naver kakao nintendo pokemon pikachu
lego disney pixar mcdonalds starbucks kfc coca_cola pepsi nike adidas gucci chanel ikea nvidia chatgpt seoul busan incheon
jeju daegu korea tokyo osaka kyoto paris eiffel_tower harry_potter hogwarts star_wars darth_vader marvel spiderman batman
superman iron_man elsa mickey_mouse hello_kitty bts messi ronaldo beethoven mozart einstein newton picasso van_gogh
burger_king red_bull mercedes_benz bmw toyota ferrari porsche lamborghini mount_everest grand_canyon great_wall
burj_khalifa colosseum titanic santa_claus snow_white cinderella michael_jordan kakaotalk kimchi bibimbap taekwondo'''.split()
# Newer names that the source does not know, or knows as something else, described by words that it does know.
DESCRIBED = {
    'tesla': 'tesla car car electric', 'tiktok': 'video app dance teenager', 'naver': 'google website internet korea',
    'kakao': 'chat message phone korea', 'kakaotalk': 'chat message phone korea', 'nvidia': 'computer chip graphics',
    'chatgpt': 'robot computer conversation answer', 'bts': 'band singer music pop korea', 'blackpink': 'band singer music pop korea',
    'hello_kitty': 'cat cartoon doll cute', 'burj_khalifa': 'skyscraper tower dubai', 'pokemon': 'pokemon game cartoon monster',
    'pikachu': 'cartoon monster mouse lightning', 'elsa': 'princess ice queen cartoon', 'coupang': 'delivery shopping internet korea',
    'baemin': 'delivery food phone korea', 'squid_game': 'game death television korea', 'son_heungmin': 'soccer athlete korea',
}
BLOCK = set('''fuck shit bitch cunt nigger nigga faggot fag whore slut penis vagina rape rapist porn dick cock pussy
bastard tits boob dildo semen sperm anal anus orgasm nazi negro retard ass asshole masturbate masturbation erotic
incest pedophile blowjob cum fucking fucked fucker motherfucker bullshit niggas hitler xxx sex sexy'''.split())
SMALL = set('''a an the and or but if of at by for with to from in on be do have it its he she we they you i me my your his
her our their this that these those is are was were am as not no nor so than too very can will just should would could
may might must shall us him them who whom what which when where why how all any both each few more most other some such
own same then there here out up down off over under again once'''.split())

top = [w for w in top_n_list('en', 60000) if re.fullmatch('[a-z]{2,}', w) and w not in SMALL and w not in BLOCK]
wn.ensure_loaded()
phrases = [w for w in wn.all_lemma_names() if re.fullmatch('[a-z]{2,}(_[a-z]{2,}){1,2}', w) and not BLOCK & set(w.split('_'))]
phrases.sort(key=lambda w: -min(zipf_frequency(p, 'en') for p in w.split('_')))
phrases = [w for w in phrases if not SMALL & {w.split('_')[0], w.split('_')[-1]}]

wanted = {w for d in DESCRIBED.values() for w in d.split()} | set(top) | set(must) | set(FAMOUS) | set(phrases)
vectors = {}
with gzip.open(source, 'rt', encoding='utf8') as f:
    next(f)
    for line in f:
        word, rest = line.split(' ', 1)
        if word in wanted:
            vectors[word] = np.fromstring(rest, dtype=np.float32, sep=' ')

unit = lambda w: vectors[w] / np.linalg.norm(vectors[w])
def base(word):
    if word in DESCRIBED:
        return None
    # "waters" and "travelled" have dictionary entries of their own, but to a player they are "water" and "travel".
    # "goods" or "building" mean something else than "good" or "build", which the distance shows.
    if word in vectors and word not in must:
        for pos, limit in ('n', 0.6), ('v', 0.8):
            for end, new in (('s', ''), ('es', '')) if pos == 'n' else (('ing', ''), ('ing', 'e'), ('ed', ''), ('ed', 'e'), ('ling', ''), ('led', '')):
                m = word[:-len(end)] + new
                if word.endswith(end) and len(m) > 2 and m in vectors and wn.synsets(m, pos) and unit(m) @ unit(word) > limit:
                    merged.append((word, m))
                    return m
    own = {n for s in wn.synsets(word) for n in s.lemma_names()}
    if word in own or word in must:
        return word
    found = [m for m in (wn.morphy(word, pos) for pos in 'nvar') if m and m != word]
    return next((m for m in found if any(m in s.lemma_names() for s in wn.synsets(m))), None)

described = {name: sum(unit(w) for w in d.split()) for name, d in DESCRIBED.items()}
vectors.update(described)

common, names, forms, merged = {}, {}, {}, []
for w in top + must:
    b = base(w)
    if b is None:
        if w in vectors and len(names) < NAMES:
            names[w] = 1
        continue
    if b in BLOCK or b in SMALL:
        continue
    if b not in common and b in vectors and (len(common) < COMMON or b in must):
        common[b] = 1
    if b != w and b in common:
        forms[w] = b
for w in FAMOUS + list(DESCRIBED) + phrases:
    if w in vectors and w not in common and (w in FAMOUS or w in DESCRIBED or len(names) < NAMES + PHRASES):
        names[w] = 1
print(len(merged), 'merged, e.g.', merged[:400:9])
print('no data for:', [w for w in FAMOUS if w not in vectors])
missing = [w for w in must if w not in common]
assert not missing, missing
forms = {k: v for k, v in forms.items() if k not in common and k not in names}
words = [*common, *names]

full = np.stack([vectors[w] for w in words])
full /= np.linalg.norm(full, axis=1, keepdims=True)
_, axes = np.linalg.eigh(full.T @ full)
small = full @ axes[:, -DIMS:]
small /= np.linalg.norm(small, axis=1, keepdims=True)
packed = np.clip(np.round(small * 127 / np.abs(small).max()), -127, 127).astype(np.int8)

(here / 'vectors.json').write_text(json.dumps({
    'dims': DIMS, 'common': len(common), 'words': ' '.join(words), 'forms': ' '.join(f'{k}:{v}' for k, v in forms.items()),
    'vectors': base64.b64encode(packed.tobytes()).decode(),
}))

n = len(common)
p = packed.astype(np.float32)
p /= np.linalg.norm(p, axis=1, keepdims=True)
index = {w: i for i, w in enumerate(words)}
near = lambda m, w, k: [words[i] for i in np.argsort(-(m[:n] @ m[index[w]])) if words[i] != w][:k]
print(n, 'common,', len(names), 'names,', len(forms), 'forms; top-10 kept after shrinking:',
      np.mean([len(set(near(full, w, 10)) & set(near(p, w, 10))) for w in must]))
for w in must[::60] + must[-3:]:
    print(w, near(p, w, 12))
rank = lambda a, t: int((p[:n] @ p[index[t]] > p[index[a]] @ p[index[t]]).sum())
for a, t in [('tesla', 'car'), ('seoul', 'city'), ('new_york', 'city'), ('hyundai', 'car'), ('starbucks', 'coffee'),
             ('mozart', 'music'), ('titanic', 'boat'), ('nike', 'shoe'), ('wave', 'sea'), ('banana', 'car')]:
    if a in index: print(a, '->', t, rank(a, t))
