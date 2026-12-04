'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { formatDate } from '@/lib/format'

export const NEWS_PAGE_SIZE = 20

export type NewsListItem = {
  id: string
  title: string
  date: string
  category: string
}

type NewsListProps = {
  items: NewsListItem[]
  /** Used for the server-rendered fallback, before the URL's ?page= is read. */
  page?: number
}

export function NewsListFromUrl({ items }: { items: NewsListItem[] }) {
  const params = useSearchParams()
  const page = Number(params.get('page')) || 1
  return <NewsList items={items} page={page} />
}

export default function NewsList({ items, page = 1 }: NewsListProps) {
  const total = items.length
  const pageCount = Math.max(1, Math.ceil(total / NEWS_PAGE_SIZE))
  const current = Math.min(Math.max(1, page), pageCount)
  const offset = (current - 1) * NEWS_PAGE_SIZE
  const visible = items.slice(offset, offset + NEWS_PAGE_SIZE)

  if (total === 0) {
    return (
      <p className="font-mono text-sm text-center py-24" style={{ color: 'var(--muted)' }}>
        등록된 소식이 없습니다.
      </p>
    )
  }

  return (
    <>
      <ul className="border-t border-border">
        {visible.map((item, i) => (
          <li key={item.id}>
            <Link
              href={`/news/${item.id}`}
              className="group block border-b border-border transition-colors duration-200 hover:bg-[var(--surface)]"
            >
              <div className="grid grid-cols-1 md:grid-cols-[70px_1fr_130px] gap-1 md:gap-4 md:items-center py-3 md:py-2.5 px-1 md:px-5">
                {/* Counted from the oldest post, so numbers don't shift when new posts are added. */}
                <div className="hidden md:block font-mono text-sm text-center tabular-nums" style={{ color: 'var(--muted)' }}>
                  {total - offset - i}
                </div>
                <div className="min-w-0 flex items-start md:items-center gap-2">
                  {item.category && (
                    <span className="shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] leading-5 bg-[rgba(6,133,243,0.1)] text-highlight">
                      {item.category}
                    </span>
                  )}
                  <h2 className="font-pretendard font-semibold tracking-[-0.01em] text-base md:text-lg text-ink group-hover:text-accent transition-colors line-clamp-2 md:line-clamp-1">
                    {item.title}
                  </h2>
                </div>
                <div className="md:text-right font-mono text-xs md:text-sm whitespace-nowrap tabular-nums" style={{ color: 'var(--muted)' }}>
                  {formatDate(item.date)}
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {pageCount > 1 && (
        <nav aria-label="뉴스 페이지" className="mt-10 flex justify-center items-center gap-1 font-mono text-sm">
          <PageLink page={current - 1} disabled={current === 1} label="이전 페이지">‹</PageLink>
          {Array.from({ length: pageCount }, (_, i) => i + 1).map(n => (
            <PageLink key={n} page={n} current={n === current} label={`${n} 페이지`}>{n}</PageLink>
          ))}
          <PageLink page={current + 1} disabled={current === pageCount} label="다음 페이지">›</PageLink>
        </nav>
      )}
    </>
  )
}

function PageLink({ page, current, disabled, label, children }: {
  page: number
  current?: boolean
  disabled?: boolean
  label: string
  children: React.ReactNode
}) {
  const base = 'min-w-9 h-9 px-2 inline-flex items-center justify-center border transition-colors'
  if (disabled) {
    return <span aria-hidden="true" className={`${base} border-transparent text-[var(--border)]`}>{children}</span>
  }
  return (
    <Link
      href={page === 1 ? '/news' : `/news?page=${page}`}
      aria-label={label}
      aria-current={current ? 'page' : undefined}
      className={`${base} ${current ? 'border-accent bg-accent text-white' : 'border-border text-[var(--muted)] hover:border-accent hover:text-accent'}`}
    >
      {children}
    </Link>
  )
}
