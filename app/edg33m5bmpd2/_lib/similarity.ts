import data from './vectors.json'

// Word vectors from ConceptNet Numberbatch 19.08 (CC BY-SA 4.0), prepared by scripts/hidden-word-data.py.
// They combine meaning, shared context and relations such as "part of", which is what the game calls similarity.

const { dims, common } = data
const words = data.words.split(' ')
const index = new Map(words.map((w, i) => [w, i]))
const forms = new Map(data.forms.split(' ').map(f => f.split(':') as [string, string]))
// "new york", "new-york" and "newyork" all find "new_york".
const joined = new Map(words.filter(w => w.includes('_')).map(w => [w.replace(/_/g, ''), w]))
const vectors = (() => {
  const bytes = Buffer.from(data.vectors, 'base64')
  const all = new Int8Array(bytes.buffer, bytes.byteOffset, bytes.length)
  return words.map((_, i) => {
    const v = Float32Array.from(all.subarray(i * dims, (i + 1) * dims))
    const length = Math.hypot(...Array.from(v))
    return v.map(x => x / length)
  })
})()

/** The dictionary entry for what someone typed ("Waves" -> "wave"), or null if the word is unknown. */
export function lookUp(input: string): string | null {
  const typed = input.normalize('NFKC').toLowerCase().trim().replace(/[’']s$/, '')
  const key = typed.replace(/[^a-z]+/g, '')
  if (!key || /[^a-z\s'’.&_-]/.test(typed)) return null
  if (index.has(key)) return key
  return joined.get(key) ?? forms.get(key) ?? null
}

/** A guess is right in any form of the word: "stair" for "stairs", "babies" for "baby". */
export const isAnswer = (entry: string, answer: string) => entry === answer || (`${entry}s` === answer && entry !== 'new') || entry === `${answer}s`

function dot(a: Float32Array, b: Float32Array) {
  let sum = 0
  for (let i = 0; i < dims; i++) sum += a[i] * b[i]
  return sum
}

/** 1 = the closest of all common words. Names are measured against the common words but take no place themselves. */
function rankOf(entry: string, answer: string) {
  const a = index.get(answer)!
  const e = index.get(entry)!
  const own = dot(vectors[a], vectors[e])
  let rank = 1
  for (let i = 0; i < common; i++) if (i !== a && i !== e && dot(vectors[a], vectors[i]) > own) rank++
  return rank
}

// The percentage comes from the rank, so 95% is equally hard for every hidden word: its 10 closest words.
const SCALE = [[1, 99.5], [10, 95], [100, 80], [1000, 45], [common, 1]]
export function percentOf(rank: number) {
  const x = Math.log10(Math.min(rank, common))
  const i = Math.max(1, SCALE.findIndex(([r]) => x <= Math.log10(r)))
  const [[r0, p0], [r1, p1]] = [SCALE[i - 1], SCALE[i]]
  const part = (x - Math.log10(r0)) / (Math.log10(r1) - Math.log10(r0))
  return Math.round((p0 + (p1 - p0) * part) * 10) / 10
}

export type Match = { rank: number; percent: number }
export function compare(entry: string, answer: string): Match {
  const rank = rankOf(entry, answer)
  return { rank, percent: percentOf(rank) }
}

/** Hints may not contain the answer: "seas", "sea lion" and "seaside" for "sea", but "season" is fine. */
export function givesAway(entry: string, answer: string) {
  if (isAnswer(entry, answer)) return true
  if (entry.includes('_')) return entry.split('_').some(p => isAnswer(forms.get(p) ?? p, answer))
  return answer.length > 2 && (entry.startsWith(answer) || entry.endsWith(answer)) && rankOf(entry, answer) <= 300
}

/** A strong hint (95% or more), for a presenter who gave none. */
export function strongHint(answer: string, used: string[]) {
  const a = index.get(answer)!
  const near = vectors.slice(0, common).map((v, i) => [dot(vectors[a], v), i]).sort((x, y) => y[0] - x[0])
    .slice(0, 40).map(([, i]) => words[i]).filter(w => !used.includes(w) && !givesAway(w, answer))
  const strong = near.filter(w => rankOf(w, answer) <= 10)
  return strong[Math.floor(Math.random() * strong.length)] ?? near[0]
}
