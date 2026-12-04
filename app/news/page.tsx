import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getNews } from '@/lib/notion'
import NewsList, { NewsListFromUrl, NewsListItem } from './_components/NewsList'

export const revalidate = 60

export const metadata: Metadata = { title: 'News' }

export default async function NewsPage() {
  const news = await getNews()
  // Only send what the list needs to the client (not the full post bodies).
  const items: NewsListItem[] = news.map(({ id, title, date, category }) => ({ id, title, date, category }))

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-10 pb-20">
      <div className="border-b border-border pb-8 mb-12">
        <p className="font-mono text-xs tracking-[0.15em] uppercase mb-4" style={{ color: 'var(--highlight)' }}>Updates</p>
        <div className="flex items-end justify-between">
          <h1 className="font-display text-5xl md:text-6xl text-accent fade-up fade-up-delay-1">News</h1>
          <span className="font-mono text-sm pb-2" style={{ color: 'var(--muted)' }}>
            {news.length} items
          </span>
        </div>
      </div>

      {/* The page stays statically rendered; ?page= is read on the client. */}
      <Suspense fallback={<NewsList items={items} />}>
        <NewsListFromUrl items={items} />
      </Suspense>
    </div>
  )
}
