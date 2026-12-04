'use client'

import { useState } from 'react'

type Lang = 'ko' | 'en'

// Korean and English versions of the same biography: show one at a time
// instead of stacking both, so readers don't read the same story twice.
export default function BiographyTabs({ ko, en }: { ko: string[]; en: string[] }) {
  const [lang, setLang] = useState<Lang>('ko')
  const tabs: { id: Lang; label: string }[] = [
    { id: 'ko', label: '한국어' },
    { id: 'en', label: 'English' },
  ]
  const paragraphs = lang === 'ko' ? ko : en

  return (
    <div>
      <div role="tablist" aria-label="소개 언어" className="inline-flex border border-border mb-5">
        {tabs.map(t => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`bio-tab-${t.id}`}
            aria-selected={lang === t.id}
            aria-controls="bio-panel"
            onClick={() => setLang(t.id)}
            className={`px-3 h-8 text-xs font-sans transition-colors ${
              lang === t.id ? 'bg-accent text-white' : 'text-muted hover:text-accent'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id="bio-panel" role="tabpanel" aria-labelledby={`bio-tab-${lang}`} lang={lang} className="space-y-4 text-sm text-muted">
        {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      </div>
    </div>
  )
}
