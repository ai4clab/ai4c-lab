'use client'

import StaticImage from '@/components/StaticImage'
import { useEffect, useState } from 'react'
import { HERO_IMAGES } from '@/lib/heroImages'

const SLIDE_INTERVAL_MS = 10000

type HeroSlideshowProps = {
  mode?: 'desktop' | 'mobile'
  /** Chosen on the server so the first image can be preloaded (no client-side swap). */
  startIndex?: number
}

export default function HeroSlideshow({ mode = 'desktop', startIndex = 0 }: HeroSlideshowProps) {
  const count = HERO_IMAGES.length
  const [activeIndex, setActiveIndex] = useState(startIndex % count)
  // Only images that have been shown (plus the next one, preloaded for the crossfade)
  // are mounted, instead of downloading all 12 up front.
  const [mounted, setMounted] = useState<Set<number>>(() => new Set([startIndex % count]))

  useEffect(() => {
    setMounted(prev => {
      const next = (activeIndex + 1) % count
      if (prev.has(activeIndex) && prev.has(next)) return prev
      return new Set(prev).add(activeIndex).add(next)
    })
  }, [activeIndex, count])

  useEffect(() => {
    // Respect users who asked the OS for less motion: keep the first image static.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const timer = window.setInterval(() => {
      setActiveIndex(prev => (prev + 1) % count)
    }, SLIDE_INTERVAL_MS)

    return () => window.clearInterval(timer)
  }, [count])

  const slideImages = HERO_IMAGES.map((src, index) =>
    mounted.has(index) ? (
      <StaticImage
        key={src}
        src={src}
        alt=""
        fill
        priority={index === startIndex % count}
        sizes={mode === 'mobile' ? '(max-width: 767px) 100vw, 1px' : '(max-width: 767px) 1px, (max-width: 1280px) 44vw, 760px'}
        className={
          mode === 'mobile'
            ? 'object-cover object-center transition-opacity duration-[1800ms] ease-in-out'
            : 'object-cover object-right transition-opacity duration-[1800ms] ease-in-out'
        }
        style={{ opacity: index === activeIndex ? 1 : 0 }}
      />
    ) : null
  )

  if (mode === 'mobile') {
    return <div className="absolute inset-0 pointer-events-none" aria-hidden="true">{slideImages}</div>
  }

  return (
    <div
      aria-hidden="true"
      className="hidden md:block absolute inset-y-0 right-0 pointer-events-none z-[1] overflow-hidden"
      style={{ width: 'min(56vw, 88vh)', maxWidth: '860px' }}
    >
      <div className="relative h-full w-full flex justify-end overflow-hidden">
        <div
          className="relative h-full aspect-square mr-0"
          style={{
            WebkitMaskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.42) 28%, rgba(0,0,0,0.82) 58%, rgba(0,0,0,1) 86%)',
            maskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.42) 28%, rgba(0,0,0,0.82) 58%, rgba(0,0,0,1) 86%)',
          }}
        >
          {slideImages}
        </div>

        <div
          className="absolute inset-y-0 left-0 w-[42%]"
          style={{
            background: 'var(--paper)',
            WebkitMaskImage: 'linear-gradient(to right, rgba(0,0,0,0.98) 0%, rgba(0,0,0,0.72) 48%, rgba(0,0,0,0) 100%)',
            maskImage: 'linear-gradient(to right, rgba(0,0,0,0.98) 0%, rgba(0,0,0,0.72) 48%, rgba(0,0,0,0) 100%)',
          }}
        />
      </div>
    </div>
  )
}
