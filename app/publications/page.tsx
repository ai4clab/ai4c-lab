import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getPublications } from '@/lib/notion'
import PublicationsKpi from './PublicationsKpi'
import PublicationsBrowser, { PublicationsBrowserFromUrl } from './PublicationsBrowser'

export const revalidate = 60

export const metadata: Metadata = { title: 'Publications' }

function computeHIndex(citations: number[]): number {
  const sorted = [...citations].sort((a, b) => b - a)
  let h = 0
  while (h < sorted.length && sorted[h] >= h + 1) h++
  return h
}

export default async function PublicationsPage() {
  const pubs = await getPublications()
  const totalCitations = pubs.reduce((sum, p) => sum + (p.citations || 0), 0)
  const hIndex = computeHIndex(pubs.map(p => p.citations || 0))

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-10 pb-20">
      {/* Header */}
      <div className="border-b border-border pb-8 mb-10">
        <p className="font-mono text-xs tracking-[0.12em] uppercase mb-4" style={{ color: 'var(--highlight)' }}>Research Output</p>
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <h1 className="font-display text-5xl md:text-6xl text-accent fade-up fade-up-delay-1">Publications</h1>
          <PublicationsKpi paperCount={pubs.length} totalCitations={totalCitations} hIndex={hIndex} />
        </div>
      </div>

      {pubs.length === 0 ? (
        <p className="font-mono text-sm text-center py-24" style={{ color: 'var(--muted)' }}>
          등록된 논문이 없습니다.
        </p>
      ) : (
        // The page stays statically rendered; ?q=, ?topic= and ?year= are read on the client.
        <Suspense fallback={<PublicationsBrowser pubs={pubs} />}>
          <PublicationsBrowserFromUrl pubs={pubs} />
        </Suspense>
      )}
    </div>
  )
}
