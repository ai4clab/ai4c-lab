import Link from 'next/link'
import { Suspense } from 'react'
import { getNews, getPublications } from '@/lib/notion'
import { buildNotionImageProxyUrl } from '@/lib/notionImage'
import HeroSlideshow from '@/components/HeroSlideshow'
import StaticImage from '@/components/StaticImage'
import { HERO_IMAGE_COUNT } from '@/lib/heroImages'
import { RESEARCH_TOPICS, ResearchTopicId, matchesTopic } from '@/lib/researchTopics'

const researchAreas: { id: ResearchTopicId; desc: string; image: string }[] = [
  {
    id: 'sensing',
    desc: 'Computer vision and wearable sensors for automated worker monitoring, safety analysis, productivity tracking, and health assessment.',
    image: '/src/sensing.webp',
  },
  {
    id: 'arvr',
    desc: 'Immersive virtual reality training and augmented reality-assisted tasks for design collaboration and safety awareness.',
    image: '/src/arvr.webp',
  },
  {
    id: 'exoskeleton',
    desc: 'Active and passive wearable robots for reducing musculoskeletal disorders and enhancing worker performance in construction.',
    image: '/src/exoskeleton.webp',
  },
  {
    id: 'bim',
    desc: 'AI-powered architectural conceptual design generation and BIM data tokenization for intelligent project management.',
    image: '/src/bim.webp',
  },
]

const heroKeywords = ['Deep Learning', 'Sensing Technology', 'Robotics', 'Generative AI']

type TopicStats = Partial<Record<ResearchTopicId, { papers: number; citations: number }>>

async function getTopicStats(): Promise<TopicStats> {
  try {
    const pubs = await getPublications()
    const stats: TopicStats = {}
    for (const topic of RESEARCH_TOPICS) {
      const matched = pubs.filter(p => matchesTopic(p.title, topic))
      if (matched.length === 0) continue
      stats[topic.id] = {
        papers: matched.length,
        citations: matched.reduce((sum, p) => sum + (p.citations || 0), 0),
      }
    }
    return stats
  } catch {
    // Stats are decorative: if Notion is unavailable, render the cards without them.
    return {}
  }
}

function TechnologyIcon({ kind }: { kind: string }) {
  if (kind === 'sensing') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 14a8 8 0 0 1 16 0" />
        <path d="M4 17v2M8 17v2M12 15v4M16 17v2M20 17v2" />
        <circle cx="12" cy="10" r="1" fill="#ffffff" />
      </svg>
    )
  }

  if (kind === 'arvr') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 12a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v7h-7l-1-2h-2l-1 2H3z" />
        <circle cx="8" cy="13" r="1" fill="#ffffff" />
        <circle cx="16" cy="13" r="1" fill="#ffffff" />
      </svg>
    )
  }

  if (kind === 'exoskeleton') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 6h12v2h-12z" fill="#ffffff" />
        <path d="M10 8v4M14 8v4" />
        <path d="M6 12h12" />
        <path d="M8 12v5M16 12v5" />
        <path d="M6 17h4v-1h-4v1M14 17h4v-1h-4v1" fill="#ffffff" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
      <path d="M7 4v16M12 4v16M17 4v16" />
    </svg>
  )
}

export const revalidate = 60

function NewsShell({ children }: { children: React.ReactNode }) {
  return (
    <section className="px-8 py-12 md:pt-20 md:pb-20 bg-surface">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-end justify-between mb-8 border-b border-border pb-6">
          <div>
            <p className="font-sans text-xs tracking-[0.15em] uppercase mb-3 text-highlight">Updates</p>
            <h2 className="font-display text-4xl md:text-5xl text-accent">News</h2>
          </div>
          <Link href="/news" className="font-sans text-sm pb-1 tracking-[0.05em] text-muted transition-colors hover:text-accent">
            더보기 +
          </Link>
        </div>
        <div className="grid md:grid-cols-2 gap-6">{children}</div>
      </div>
    </section>
  )
}

// Same footprint as the real cards, so the page doesn't jump when news loads.
function NewsSkeleton() {
  return (
    <NewsShell>
      {[0, 1].map(i => (
        <div key={i} aria-hidden="true" className="border border-border bg-paper grid grid-cols-[38%_62%] h-[190px] animate-pulse">
          <div className="bg-surface" />
          <div className="p-5 space-y-3">
            <div className="h-5 w-4/5 bg-surface" />
            <div className="h-5 w-3/5 bg-surface" />
            <div className="h-3 w-full bg-surface mt-5" />
            <div className="h-3 w-11/12 bg-surface" />
          </div>
        </div>
      ))}
    </NewsShell>
  )
}

async function NewsSection() {
  let recentNews: Awaited<ReturnType<typeof getNews>> = []
  try {
    recentNews = (await getNews()).slice(0, 2)
  } catch {
    // The home page should still render if Notion is unavailable.
    return null
  }
  if (recentNews.length === 0) return null

  return (
    <NewsShell>
          {recentNews.map((item) => (
            <Link
              key={item.id}
              href={`/news/${item.id}`}
              className="group border overflow-hidden block border-border bg-paper"
            >
              <div className="grid grid-cols-[38%_62%] h-[190px]">
                <div className="relative overflow-hidden">
                  {item.imageUrl ? (
                    <img
                      src={buildNotionImageProxyUrl(item.imageUrl, 480, 400, 'cover')}
                      alt={item.title}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="absolute inset-0 bg-surface" />
                  )}
                </div>
                <div className="p-5 flex flex-col overflow-hidden">
                  <h3
                    className="font-pretendard font-semibold tracking-[-0.01em] text-lg leading-snug mb-2 line-clamp-2 group-hover:text-accent transition-colors text-ink"
                  >
                    {item.title}
                  </h3>
                  {item.content && (
                    <p
                      className="font-sans text-[12px] leading-5 line-clamp-4 flex-1 text-muted"
                    >
                      {item.content}
                    </p>
                  )}
                </div>
              </div>
            </Link>
          ))}
    </NewsShell>
  )
}

async function ResearchSectionWithStats() {
  return <ResearchSection stats={await getTopicStats()} />
}

function ResearchSection({ stats }: { stats: TopicStats }) {
  return (
    <section className="px-8 pt-12 pb-14 md:pt-20 md:pb-24">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-end justify-between mb-8 border-b border-border pb-6">
          <div>
            <p className="font-sans text-xs tracking-[0.15em] uppercase mb-3 text-highlight">Focus Areas</p>
            <h2 className="font-display text-4xl md:text-5xl text-accent">Research Domains</h2>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {researchAreas.map(area => {
            const topic = RESEARCH_TOPICS.find(t => t.id === area.id)!
            const stat = stats[area.id]
            return (
              <Link
                key={area.id}
                href={`/publications?topic=${area.id}`}
                aria-label={`${topic.title} 관련 논문 보기`}
                className="group border overflow-hidden block border-border bg-paper"
              >
                <div className="grid grid-cols-1 sm:grid-cols-[40%_60%] min-h-[280px]">
                  <div className="relative min-h-[220px] sm:min-h-0 overflow-hidden">
                    <StaticImage
                      src={area.image}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 40vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute top-4 left-4 w-10 h-10 flex items-center justify-center font-sans text-sm"
                      style={{ background: 'var(--accent)', color: 'white' }}>
                      <TechnologyIcon kind={area.id} />
                    </div>
                  </div>
                  <div className="p-8 flex flex-col min-h-[280px]">
                    <h3 className="font-display text-2xl leading-[1.15] mb-4 transition-colors group-hover:text-accent text-ink">{topic.title}</h3>
                    <p className="font-sans text-[13px] leading-6 flex-1 text-muted">{area.desc}</p>
                    <div className="mt-auto pt-5 border-t flex items-end justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
                      {stat ? (
                        <div className="flex gap-7">
                          <div>
                            <p className="font-display text-xl leading-none tabular-nums text-ink">{stat.papers.toLocaleString('en-US')}</p>
                            <p className="font-sans text-[10px] tracking-[0.15em] uppercase mt-1 text-muted">Papers</p>
                          </div>
                          <div>
                            <p className="font-display text-xl leading-none tabular-nums text-ink">{stat.citations.toLocaleString('en-US')}</p>
                            <p className="font-sans text-[10px] tracking-[0.15em] uppercase mt-1 text-muted">Citations</p>
                          </div>
                        </div>
                      ) : <span />}
                      <span className="font-sans text-xs whitespace-nowrap transition-colors group-hover:text-accent text-muted">
                        논문 보기 →
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default function HomePage() {
  // Picked on the server (re-rolled on every ISR revalidation) so the first slide can be preloaded.
  const heroStartIndex = Math.floor(Math.random() * HERO_IMAGE_COUNT)

  return (
    <div>
      {/* ── Hero ── */}
      <section className="relative md:min-h-[88vh] flex items-center overflow-hidden px-8">
        <HeroSlideshow startIndex={heroStartIndex} />

        {/* Background grid */}
        <div className="absolute inset-0 pointer-events-none" style={{
          backgroundImage: 'linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)',
          backgroundSize: '60px 60px',
          opacity: 0.5,
          WebkitMaskImage: 'linear-gradient(to right, rgba(0,0,0,1) 0%, rgba(0,0,0,0.92) 38%, rgba(0,0,0,0.55) 64%, rgba(0,0,0,0) 90%)',
          maskImage: 'linear-gradient(to right, rgba(0,0,0,1) 0%, rgba(0,0,0,0.92) 38%, rgba(0,0,0,0.55) 64%, rgba(0,0,0,0) 90%)',
        }} />
        <div className="max-w-6xl mx-auto w-full relative z-10 pt-8 pb-14 md:pt-16 md:pb-24">
          <p className="font-sans text-[11px] tracking-[0.12em] mb-4 md:text-sm md:tracking-[0.125em] md:mb-6 uppercase fade-up fade-up-delay-1 text-highlight">
            {/* Too long for one line on phones: break deliberately between the two parts there. */}
            <span className="block md:inline">Hanyang University</span>
            <span className="hidden md:inline"> · </span>
            <span className="block md:inline">Architectural Engineering</span>
          </p>
          <h1 className="hidden md:block font-display text-6xl md:text-8xl leading-none text-accent mb-10 fade-up fade-up-delay-2"
            style={{ letterSpacing: '-0.02em' }}>
            AI for<br />
            <span style={{ fontWeight: 'bold' }}>Construction</span><br />
            Laboratory
          </h1>

          <div className="md:hidden relative -mx-8 mb-8 overflow-hidden">
            <HeroSlideshow mode="mobile" startIndex={heroStartIndex} />
            <div className="absolute inset-0 bg-black/50" />
            <h1 className="relative z-10 font-display text-[clamp(2.75rem,14.5vw,4.875rem)] leading-[0.95] text-white px-8 py-12 fade-up fade-up-delay-2"
              style={{ letterSpacing: '-0.02em' }}>
              AI for<br />
              <span style={{ fontWeight: 'bold' }}>Construction</span><br />
              Laboratory
            </h1>
          </div>

          <div className="max-w-xl">
            <p className="text-base md:text-lg leading-[1.7] mb-8 md:mb-12 fade-up fade-up-delay-3 text-muted">
              건축과 인공지능의 교차점에서, <strong>건설인공지능연구실(AI4C)</strong>은 건설 산업과 우리가 살아가는 공간의 스마트하고 지속가능한 미래를 그려갑니다. <br />
              {heroKeywords.map(keyword => (
                <span key={keyword}>
                  <span className="chip chip-inline">{keyword}</span>{' '}
                </span>
              ))}
              등의 <strong>첨단기술을 건축공학에 접목하여</strong> 공간을 설계하고, 짓고, 운영하는 방식을 새롭게 정의합니다.
            </p>
            <div className="flex flex-wrap gap-3 md:gap-4 fade-up fade-up-delay-4">
              <Link href="/publications" className="px-5 py-2.5 md:px-6 md:py-3 text-sm font-sans tracking-[0.05em] text-white bg-accent transition-colors hover:bg-accent-hover">
                Our Research →
              </Link>
              <Link href="/members" className="px-5 py-2.5 md:px-6 md:py-3 text-sm font-sans tracking-[0.05em] border border-ink text-ink transition-colors hover:bg-hover-tint hover:text-accent">
                Meet the Team
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── News ── */}
      <Suspense fallback={<NewsSkeleton />}>
        <NewsSection />
      </Suspense>

      {/* ── Research Areas ── */}
      <Suspense fallback={<ResearchSection stats={{}} />}>
        <ResearchSectionWithStats />
      </Suspense>

      {/* ── Contact Strip ── */}
      <section className="px-8 py-12 md:py-20 bg-accent">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          <div>
            <h2 className="font-display text-3xl text-white mb-2">Get in Touch</h2>
            <p className="font-sans text-sm text-white/60">
              함께 연구하고 싶으신가요? 공동 연구나 연구실 합류에 관심 있으시면 언제든 연락 주세요.
            </p>
          </div>
          <a href="mailto:junoseo@hanyang.ac.kr"
            className="px-8 py-4 font-sans text-sm font-bold tracking-wide border border-white text-white transition-all hover:bg-white hover:text-accent inline-flex items-center gap-2"
            style={{ letterSpacing: '0.08em' }}>
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="w-[1.35em] h-[1.35em]"
              style={{ transform: 'translateY(1.5px)' }}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" ry="2" />
              <path d="M4 7l8 6 8-6" />
            </svg>
            <span>메일 보내기</span>
          </a>
        </div>
      </section>
    </div>
  )
}
