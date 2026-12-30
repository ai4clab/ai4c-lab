import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getNews } from '@/lib/notion'
import { buildNotionImageProxyUrl } from '@/lib/notionImage'
import { formatDate } from '@/lib/format'

export const revalidate = 60

type Params = { params: Promise<{ id: string }> }

function splitParagraphs(text: string) {
  return text
    .split(/\n+/)
    .map(line => line.trim())
    .filter(Boolean)
}

function summarize(text: string, max = 120) {
  const oneLine = text.replace(/\s+/g, ' ').trim()
  return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params
  const item = (await getNews()).find(n => n.id === id)
  if (!item) return { title: 'News' }

  const description = summarize(item.content || '') || undefined
  return {
    title: item.title,
    description,
    openGraph: { title: item.title, description, type: 'article' },
    twitter: { title: item.title, description },
  }
}

export default async function NewsDetailPage({ params }: Params) {
  const { id } = await params
  const news = await getNews()
  const index = news.findIndex(n => n.id === id)
  if (index === -1) notFound()

  const item = news[index]
  // The list is sorted newest first.
  const newer = index > 0 ? news[index - 1] : null
  const older = index < news.length - 1 ? news[index + 1] : null
  const paragraphs = splitParagraphs(item.content || '')
  const hasImages = item.imageUrls.length > 0

  const article = (
    <div>
      <div className="border-b border-border pb-6 mb-8">
        <p className="font-sans text-xs tracking-[0.15em] uppercase mb-3 text-highlight">
          {item.category || 'Updates'}
        </p>
        <h1 className="font-pretendard font-bold tracking-[-0.02em] text-[2.1rem] md:text-[2.6rem] leading-[1.25] text-accent fade-up fade-up-delay-1">{item.title}</h1>
        <p className="font-sans text-sm mt-4 tabular-nums text-muted">{formatDate(item.date)}</p>
      </div>
      <div className="space-y-5 text-base leading-relaxed text-muted">
        {paragraphs.length > 0 ? (
          paragraphs.map((paragraph, i) => <p key={i}>{paragraph}</p>)
        ) : (
          <p>내용이 없습니다.</p>
        )}
      </div>
      {item.link && (
        <a
          href={item.link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 mt-8 px-4 py-2 border border-ink text-sm font-sans text-ink transition-colors hover:bg-hover-tint hover:text-accent"
        >
          원문 보기 ↗
        </a>
      )}
    </div>
  )

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-10 pb-20">
      <div className="mb-10">
        <Link href="/news" className="font-sans text-xs tracking-[0.15em] uppercase text-highlight">
          ← Back to News
        </Link>
      </div>

      {hasImages ? (
        <div className="grid gap-10 md:grid-cols-[1fr_2fr] items-start">
          <div className="flex flex-col gap-4 md:w-full">
            {item.imageUrls.map((imageUrl, i) => (
              <div key={`${imageUrl}-${i}`} className="w-full overflow-hidden border border-border bg-surface">
                <img src={buildNotionImageProxyUrl(imageUrl, 1600, 0, 'inside')} decoding="async" alt={`${item.title} 사진 ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} className="block w-full h-auto" />
              </div>
            ))}
          </div>
          {/* Text first on mobile; on desktop it stays in view while the image column scrolls. */}
          <div className="order-first md:order-none md:sticky md:top-[calc(var(--nav-height)+2rem)]">
            {article}
          </div>
        </div>
      ) : (
        <div className="max-w-4xl">{article}</div>
      )}

      <nav aria-label="이전·다음 글" className="mt-16 grid sm:grid-cols-2 gap-4 border-t border-border pt-8">
        {older ? <AdjacentLink item={older} label="이전 글" /> : <span className="hidden sm:block" />}
        {newer && <AdjacentLink item={newer} label="다음 글" alignRight />}
      </nav>
    </div>
  )
}

function AdjacentLink({ item, label, alignRight }: { item: { id: string; title: string }; label: string; alignRight?: boolean }) {
  return (
    <Link
      href={`/news/${item.id}`}
      className={`group block border border-border p-4 transition-colors hover:border-accent ${alignRight ? 'sm:text-right' : ''}`}
    >
      <span className="font-sans text-xs text-muted">
        {alignRight ? `${label} →` : `← ${label}`}
      </span>
      <span className="block mt-1 font-pretendard font-semibold tracking-[-0.01em] text-ink line-clamp-2 group-hover:text-accent transition-colors">
        {item.title}
      </span>
    </Link>
  )
}
