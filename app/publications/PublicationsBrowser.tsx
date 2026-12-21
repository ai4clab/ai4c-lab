'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { Publication } from '@/lib/notion'
import { getResearchTopic, matchesTopic } from '@/lib/researchTopics'
import { trackEvent } from '@/lib/analytics'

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

  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of pubs) counts.set(groupKey(p), (counts.get(groupKey(p)) ?? 0) + 1)
    return counts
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

  // Report a search once typing has paused, not on every keystroke.
  useEffect(() => {
    const term = q.trim()
    if (!term) return
    const t = window.setTimeout(() => {
      trackEvent('search', { search_term: term, results_count: filtered.length, topic: topicId, year })
    }, 1200)
    return () => window.clearTimeout(t)
    // Only a new search term is a new search; filter changes are tracked as clicks/changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  const isFiltered = Boolean(q.trim() || topic || year)
  const reset = () => { setQ(''); setTopicId(''); setYear('') }

  return (
    <>
      {/* Controls */}
      <div className="mb-10 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center">
          <label className="relative flex-1">
            <span className="sr-only">논문 검색</span>
            <svg viewBox="0 0 24 24" aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="제목, 저자, 저널로 검색"
              className="w-full h-11 pl-9 pr-3 border border-border bg-white text-sm placeholder:text-muted focus:border-highlight"
            />
          </label>
          <label className="md:w-56">
            <span className="sr-only">연도</span>
            <select
              data-analytics-label="publication_year"
              value={year}
              onChange={e => setYear(e.target.value)}
              className="w-full h-11 px-3 border border-border bg-white text-sm"
            >
              <option value="">전체 연도</option>
              {allGroups.map(k => (
                <option key={k} value={k}>
                  {groupLabel(k)} ({groupCounts.get(k) ?? 0})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-sans text-xs text-muted" aria-live="polite">
          <span>{isFiltered ? `${filtered.length} / ${pubs.length} papers` : `${pubs.length} papers`}</span>
          {/* Topic filter only arrives from the home page's Research Domains cards (?topic=). */}
          {topic && (
            <span className="chip text-xs pl-2 pr-1 gap-1">
              {topic.title}
              <button
                type="button"
                onClick={() => setTopicId('')}
                aria-label={`${topic.title} 분야 필터 해제`}
                className="inline-flex items-center justify-center w-4 h-4 hover:bg-white/25 transition-colors"
              >
                <svg viewBox="0 0 12 12" aria-hidden="true" className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 3l6 6M9 3l-6 6" /></svg>
              </button>
            </span>
          )}
          {isFiltered && (
            <button type="button" onClick={reset} className="underline underline-offset-2 hover:text-accent">
              필터 초기화
            </button>
          )}
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="font-sans text-sm text-center py-24 text-muted">
          조건에 맞는 논문이 없습니다.
        </p>
      ) : (
        groups.map(({ key, items }) => (
          <section key={key} className="mb-16" aria-labelledby={`pub-group-${key}`}>
            <div
              className="sticky flex items-center gap-4 py-3 -mx-4 px-4 bg-white border-b border-border z-20"
              style={{ top: 'var(--nav-height)' }}
            >
              <h2 id={`pub-group-${key}`} className="font-display text-4xl text-accent">{groupLabel(key)}</h2>
              <span className="font-sans text-xs font-medium text-ink">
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

function PublicationRow({ pub }: { pub: Publication }) {
  const key = groupKey(pub)
  const isUnderReview = key === UNDER_REVIEW

  return (
    <article className="border-b border-border bg-white transition-colors duration-700 ease-in-out hover:bg-hover-tint py-[1.333rem] -mx-4 px-4">
      <div className="flex items-start justify-between gap-6">
        <div className="flex-1 min-w-0">
          <h3 className="font-display text-2xl text-ink mb-2 leading-snug flex flex-wrap items-center gap-2" style={{ fontWeight: 600 }}>
            {pub.url ? (
              <a href={pub.url} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-highlight">
                {pub.title}
                <span className="ml-2 text-sm font-sans text-muted" aria-hidden="true">↗</span>
                <span className="sr-only"> (새 창)</span>
              </a>
            ) : (
              <span>{pub.title}</span>
            )}
            {isUnderReview && (
              <span className="chip">
                Under Review
              </span>
            )}
          </h3>
          {pub.authors && (
            <p className="text-sm mb-3 text-muted">{pub.authors}</p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {pub.journal && (
              <span className="font-sans text-xs text-accent">{pub.journal}</span>
            )}
            {!isUnderReview && (
              <span className="font-sans text-xs font-medium text-accent">{key}</span>
            )}
          </div>
        </div>

        {pub.citations > 0 && (
          <div className="flex-shrink-0 text-center min-w-[60px]">
            <p className="font-display text-3xl text-accent leading-none">{pub.citations}</p>
            <p className="font-sans text-xs mt-1 text-muted">cited</p>
          </div>
        )}
      </div>
    </article>
  )
}
