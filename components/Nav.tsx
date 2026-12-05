'use client'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

const links = [
  { href: '/', label: 'Home' },
  { href: '/professor', label: 'Professor' },
  { href: '/members', label: 'Members' },
  { href: '/publications', label: 'Publications' },
  { href: '/projects', label: 'Projects' },
  { href: '/news', label: 'News' },
]

export default function Nav() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  // Treat sub-routes (e.g. /news/[id]) as part of their section.
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`))
  const headerRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)

  // Close the mobile menu whenever the route changes (incl. browser back/forward).
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  // While open: close on Escape (returning focus to the toggle) or on a click outside the header.
  useEffect(() => {
    if (!open) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
      }
    }
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) setOpen(false)
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  return (
    <header ref={headerRef} style={{ borderBottom: '1px solid var(--border)', background: 'var(--paper)' }}
      className="sticky top-0 z-50">
      <nav aria-label="주 메뉴" className="max-w-6xl mx-auto px-8 h-14 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center hover:opacity-80 transition-opacity" aria-label="AI4C Lab home">
          <Image
            src="/src/logo3.svg"
            alt="AI4C Lab logo"
            width={220}
            height={80}
            priority
            className="h-11 w-auto"
          />
        </Link>

        {/* Desktop links */}
        <ul className="hidden md:flex items-center gap-8">
          {links.map(l => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={isActive(l.href) ? 'page' : undefined}
                className="text-[1.05rem] font-display uppercase tracking-[0.01em] transition-colors"
                style={{ color: isActive(l.href) ? 'var(--accent)' : 'var(--muted)', fontWeight: isActive(l.href) ? '600' : '400' }}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        {/* Mobile hamburger. -mr-2 cancels the p-2 hit area so the icon lines up with the page padding, like the logo.
            Open state: the outer bars move to the middle bar (gap 6px + bar 1.5px = 7.5px) before rotating,
            so both cross at the exact center. */}
        <button
          ref={toggleRef}
          type="button"
          className="md:hidden -mr-2 flex flex-col gap-1.5 p-2"
          onClick={() => setOpen(o => !o)}
          aria-label={open ? '메뉴 닫기' : '메뉴 열기'}
          aria-expanded={open}
          aria-controls="mobile-menu"
        >
          <span aria-hidden="true" style={{ width: 22, height: 1.5, background: 'var(--ink)', display: 'block', transition: 'all 0.3s', transform: open ? 'translateY(7.5px) rotate(45deg)' : 'none' }} />
          <span aria-hidden="true" style={{ width: 22, height: 1.5, background: 'var(--ink)', display: 'block', opacity: open ? 0 : 1 }} />
          <span aria-hidden="true" style={{ width: 22, height: 1.5, background: 'var(--ink)', display: 'block', transition: 'all 0.3s', transform: open ? 'translateY(-7.5px) rotate(-45deg)' : 'none' }} />
        </button>
      </nav>

      {/* Mobile menu */}
      {open && (
        <div id="mobile-menu" className="md:hidden border-t border-border px-8 py-6 flex flex-col gap-4 bg-paper">
          {links.map(l => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)}
              aria-current={isActive(l.href) ? 'page' : undefined}
              className="text-[1.05rem] font-display uppercase tracking-[0.01em]"
              style={{ color: isActive(l.href) ? 'var(--accent)' : 'var(--ink)' }}>
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  )
}
