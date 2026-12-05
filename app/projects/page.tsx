import type { Metadata } from 'next'
import { getProjects, Project } from '@/lib/notion'
import { buildNotionImageProxyUrl } from '@/lib/notionImage'
import Image from 'next/image'

export const revalidate = 60

export const metadata: Metadata = { title: 'Projects' }

function isOngoingStatus(status: string): boolean {
  return status.toLowerCase().replace(/[^a-z]/g, '') === 'ongoing'
}

// Sort key from the start of the free-text period, e.g. "2024.03 – 2026.02" → 202403.
function periodStartKey(period: string): number {
  const m = period.match(/(\d{4})(?:\s*[.\-/년]\s*(\d{1,2}))?/)
  if (!m) return -1
  return Number(m[1]) * 100 + (m[2] ? Number(m[2]) : 0)
}

// Newest first; projects without a parsable period go last, alphabetically.
function compareProjects(a: Project, b: Project): number {
  const diff = periodStartKey(b.period || '') - periodStartKey(a.period || '')
  return diff !== 0 ? diff : a.title.localeCompare(b.title)
}

function ProjectCard({ p }: { p: Project }) {
  const isOngoing = isOngoingStatus(p.status || '')

  return (
    <article className="border border-border overflow-hidden flex flex-col h-full bg-paper">
      {/* Thumbnail */}
      <div className="relative w-full aspect-video overflow-hidden bg-surface">
        {p.thumbnailUrl ? (
          <Image
            src={buildNotionImageProxyUrl(p.thumbnailUrl, 1200, 0, 'inside')}
            alt={p.title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            unoptimized
            className="object-contain p-2"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="font-display text-4xl text-border">◈</span>
          </div>
        )}
        {/* Status badge */}
        <div className="absolute top-3 right-3">
          <span className={`rounded-md font-bold text-xs px-2 py-1 ${
            isOngoing ? 'bg-highlight-tint text-highlight' : 'bg-[#969696]/90 text-white'
          }`}>
            {isOngoing ? '진행 중' : '완료'}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-6 flex flex-col flex-1">
        <h3 className="font-pretendard font-semibold tracking-[-0.01em] text-xl leading-snug text-ink mb-2">
          {p.title}
        </h3>
        {p.period && (
          <p className="font-sans text-xs mb-3 text-highlight">{p.period}</p>
        )}
        {p.description && (
          <p className="text-sm leading-relaxed mb-4 whitespace-pre-line text-muted">
            {p.description}
          </p>
        )}
        {/* Tags */}
        <div className="flex flex-wrap gap-2 mt-auto pt-4 border-t border-border min-h-[44px] content-start">
          {p.tags.map(tag => (
            <span key={tag} className="font-sans text-xs px-2 py-0.5 bg-surface text-muted">
              {tag}
            </span>
          ))}
        </div>
      </div>
    </article>
  )
}

export default async function ProjectsPage() {
  const projects = await getProjects()
  const sorted = [...projects].sort(compareProjects)
  const ongoing = sorted.filter(p => isOngoingStatus(p.status || ''))
  const completed = sorted.filter(p => !isOngoingStatus(p.status || ''))

  return (
    <div className="max-w-6xl mx-auto px-8 pt-10 pb-20">
      {/* Header */}
      <div className="border-b border-border pb-8 mb-16">
        <p className="font-sans text-xs tracking-[0.15em] uppercase mb-4 text-highlight">Portfolio</p>
        <div className="flex items-end justify-between">
          <h1 className="font-display text-5xl md:text-6xl text-accent fade-up fade-up-delay-1">Projects</h1>
          <div className="flex gap-4 pb-2 font-sans text-xs text-muted">
            <span style={{ color: 'var(--highlight)' }}>
              {ongoing.length} ongoing
            </span>
            <span>·</span>
            <span>{completed.length} completed</span>
          </div>
        </div>
      </div>

      {projects.length === 0 ? (
        <p className="font-sans text-sm text-center py-24 text-muted">
          등록된 프로젝트가 없습니다.
        </p>
      ) : (
        <>
          {/* Ongoing */}
          {ongoing.length > 0 && (
            <div className="mb-16">
              <div className="flex items-center gap-4 mb-8">
                <div className="w-2 h-2 rounded-full animate-pulse" style={{ color: 'var(--highlight)', background: 'var(--highlight)' }} />
                <h2 className="font-sans text-sm tracking-widest uppercase text-highlight">Ongoing Research</h2>
                <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
              </div>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {ongoing.map(p => <ProjectCard key={p.id} p={p} />)}
              </div>
            </div>
          )}

          {/* Completed */}
          {completed.length > 0 && (
            <div>
              <div className="flex items-center gap-4 mb-8">
                <h2 className="font-sans text-sm tracking-widest uppercase text-muted">Completed Projects</h2>
                <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
              </div>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {completed.map(p => <ProjectCard key={p.id} p={p} />)}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
