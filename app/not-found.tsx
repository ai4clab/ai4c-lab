import Link from 'next/link'
import NotFoundTracker from '@/components/NotFoundTracker'

export default function NotFound() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-24 pb-20">
      <NotFoundTracker />
      <p className="font-sans text-xs tracking-[0.15em] uppercase mb-4 text-highlight">404</p>
      <h1 className="font-display text-5xl md:text-6xl text-accent mb-6">Page Not Found</h1>
      <p className="text-muted mb-10">요청하신 페이지를 찾을 수 없습니다. 주소가 바뀌었거나 삭제된 페이지일 수 있습니다.</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/" className="px-5 py-2.5 text-sm tracking-[0.05em] text-white bg-accent transition-colors hover:bg-accent-hover">
          홈으로
        </Link>
        <Link href="/news" className="px-5 py-2.5 text-sm tracking-[0.05em] border border-ink text-ink transition-colors hover:bg-hover-tint">
          뉴스 보기
        </Link>
      </div>
    </div>
  )
}
