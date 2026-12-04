'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { Publication } from '@/lib/notion'
import { RESEARCH_TOPICS, getResearchTopic, matchesTopic } from '@/lib/researchTopics'

const UNDER_REVIEW = 'under-review'

/** Group key: the publication year, or UNDER_REVIEW when it has no date yet. */
function groupKey(pub: Publication): string {
  if (!pub.date) return UNDER_REVIEW
  const year = new Date(pub.date).getFullYear()
  return Number.isNaN(year) ? UNDER_REVIEW : String(year)
}

function groupLabel(key: string) {
  return key === UNDER_REVIEW ? 'Under Review' : key
}

function comparePublications(a: Publication, b: Publication): number {
  const aTime = a.date ? new Date(a.date).getTime() : 0
  const bTime = b.date ? new Date(b.date).getTime() : 0
  if (aTime !== bTime) return bTime - aTime
  return a.title.localeCompare(b.title)
}

type Filters = { q: string; topic: string; year: string }

export function PublicationsBrowserFromUrl({ pubs }: { pubs: Publication[] }) {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const initial: Filters = {
    q: params.get('q') ?? '',
    topic: getResearchTopic(params.get('topic')) ? params.get('topic')! : '',
    year: params.get('year') ?? '',
  }

  return (
    <PublicationsBrowser
      pubs={pubs}
      initial={initial}
      onChange={f => {
        // Mirror filters in the URL so results can be shared or restored on reload.
        const next = new URLSearchParams()
        if (f.q.trim()) next.set('q', f.q.trim())
        if (f.topic) next.set('topic', f.topic)
        if (f.year) next.set('year', f.year)
        const qs = next.toString()
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
      }}
    />
  )
}

export default function PublicationsBrowser({ pubs, initial = { q: '', topic: '', year: '' }, onChange }: {
  pubs: Publication[]
  initial?: Filters
  onChange?: (filters: Filters) => void
}) {
  const [q, setQ] = useState(initial.q)
  const [topicId, setTopicId] = useState(initial.topic)
  const [year, setYear] = useState(initial.year)
  const topic = getResearchTopic(topicId)

  useEffect(() => {
    if (!onChange) return
    const t = window.setTimeout(() => onChange({ q, topic: topicId, year }), 250)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, topicId, year])

  // Year chips list every group that exists, independent of the other filters.
  const allGroups = useMemo(() => {
    const keys = Array.from(new Set(pubs.map(groupKey)))
    return keys.sort((a, b) => (a === UNDER_REVIEW ? -1 : b === UNDER_REVIEW ? 1 : Number(b) - Number(a)))
  }, [pubs])

  const filtered = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
    return pubs.filter(p => {
      if (topic && !matchesTopic(p.title, topic)) return false
      if (year && groupKey(p) !== year) return false
      if (terms.length) {
        const haystack = `${p.title} ${p.authors} ${p.journal}`.toLowerCase()
        if (!terms.every(t => haystack.includes(t))) return false
      }
      return true
    })
  }, [pubs, q, topic, year])

  const groups = useMemo(() => {
    const byKey = new Map<string, Publication[]>()
    for (const p of filtered) {
      const k = groupKey(p)
      if (!byKey.has(k)) byKey.set(k, [])
      byKey.get(k)!.push(p)
    }
    return allGroups
      .filter(k => byKey.has(k))
      .map(k => ({ key: k, items: byKey.get(k)!.sort(comparePublications) }))
  }, [filtered, allGroups])

  const isFiltered = Boolean(q.trim() || topic || year)
  const reset = () => { setQ(''); setTopicId(''); setYear('') }

  return (
    <>
      {/* Controls */}
      <div className="mb-10 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center">
          <label className="relative flex-1">
            <span className="sr-only">논문 검색</span>
            <svg viewBox="0 0 24 24" aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--muted)]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="제목, 저자, 저널로 검색"
              className="w-full h-11 pl-9 pr-3 border border-border bg-white text-sm placeholder:text-[var(--muted)] focus:border-highlight"
            />
          </label>
          <label className="md:w-64">
            <span className="sr-only">연구 분야</span>
            <select
              value={topicId}
              onChange={e => setTopicId(e.target.value)}
              className="w-full h-11 px-3 border border-border bg-white text-sm"
            >
              <option value="">전체 연구 분야</option>
              {RESEARCH_TOPICS.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="연도 필터">
          <YearChip active={!year} onClick={() => setYear('')}>전체</YearChip>
          {allGroups.map(k => (
            <YearChip key={k} active={year === k} onClick={() => setYear(year === k ? '' : k)}>{groupLabel(k)}</YearChip>
          ))}
        </div>

        <div className="flex items-center gap-3 font-mono text-xs" style={{ color: 'var(--muted)' }} aria-live="polite">
          <span>
            {isFiltered ? `${filtered.length} / ${pubs.length} papers` : `${pubs.length} papers`}
            {topic && <> · 분야: <strong className="text-ink">{topic.title}</strong></>}
          </span>
          {isFiltered && (
            <button type="button" onClick={reset} className="underline underline-offset-2 hover:text-accent">
              필터 초기화
            </button>
          )}
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="font-mono text-sm text-center py-24" style={{ color: 'var(--muted)' }}>
          조건에 맞는 논문이 없습니다.
        </p>
      ) : (
        groups.map(({ key, items }) => (
          <section key={key} className="mb-16" aria-labelledby={`pub-group-${key}`}>
            <div
              className="sticky flex items-center gap-4 py-3 -mx-4 px-4 bg-white border-b border-border z-20"
              style={{ top: 'var(--nav-height)' }}
            >
              <h2 id={`pub-group-${key}`} className="font-display text-4xl" style={{ color: 'var(--accent)' }}>{groupLabel(key)}</h2>
              <span className="font-mono text-xs font-medium" style={{ color: 'var(--ink)' }}>
                {items.length} {items.length === 1 ? 'paper' : 'papers'}
              </span>
            </div>
            <div className="pt-2">
              {items.map(pub => <PublicationRow key={pub.id} pub={pub} />)}
            </div>
          </section>
        ))
      )}
    </>
  )
}

function YearChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`h-8 px-3 font-mono text-xs border transition-colors ${
        active ? 'bg-accent border-accent text-white' : 'border-border text-[var(--muted)] hover:border-accent hover:text-accent'
      }`}
    >
      {children}
    </button>
  )
}

function PublicationRow({ pub }: { pub: Publication }) {
  const key = groupKey(pub)
  const isUnderReview = key === UNDER_REVIEW

  return (
    <article className="border-b border-border bg-white transition-colors duration-700 ease-in-out hover:bg-[#eef7ff] py-[1.333rem] -mx-4 px-4">
      <div className="flex items-start justify-between gap-6">
        <div className="flex-1 min-w-0">
          <h3 className="font-display text-2xl text-ink mb-2 leading-snug flex flex-wrap items-center gap-2" style={{ fontWeight: 600 }}>
            {pub.url ? (
              <a href={pub.url} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-highlight">
                {pub.title}
                <span className="ml-2 text-sm font-mono" style={{ color: 'var(--muted)' }} aria-hidden="true">↗</span>
                <span className="sr-only"> (새 창)</span>
              </a>
            ) : (
              <span>{pub.title}</span>
            )}
            {isUnderReview && (
              <span className="rounded-md px-2 py-1.5 font-mono text-xs leading-none bg-[#dff1ff] text-highlight">
                Under Review
              </span>
            )}
          </h3>
          {pub.authors && (
            <p className="text-sm mb-3" style={{ color: 'var(--muted)' }}>{pub.authors}</p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {pub.journal && (
              <span className="font-mono text-xs" style={{ color: 'var(--accent)' }}>{pub.journal}</span>
            )}
            {!isUnderReview && (
              <span className="font-mono text-xs font-medium" style={{ color: 'var(--accent)' }}>{key}</span>
            )}
          </div>
        </div>

        {pub.citations > 0 && (
          <div className="flex-shrink-0 text-center min-w-[60px]">
            <p className="font-display text-3xl text-accent leading-none">{pub.citations}</p>
            <p className="font-mono text-xs mt-1" style={{ color: 'var(--muted)' }}>cited</p>
          </div>
        )}
      </div>
    </article>
  )
}
