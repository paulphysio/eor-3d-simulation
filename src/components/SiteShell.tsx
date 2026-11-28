'use client'
import { ReactNode, useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Github, FileText, Menu, X } from 'lucide-react'
import ErrorBoundary from './ErrorBoundary'
import { ROUTES, SITE, pathFor } from '../lib/site'

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd27a" /><stop offset="0.55" stopColor="#f5a524" /><stop offset="1" stopColor="#ff6a3a" /></linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="9" fill="#0e1729" stroke="rgba(148,170,210,0.25)" />
      <path d="M16 6c3.6 4.6 6 8 6 11a6 6 0 1 1-12 0c0-3 2.4-6.4 6-11z" fill="url(#lg)" />
      <path d="M8 25h16" stroke="#3b9eff" strokeWidth="1.6" strokeLinecap="round" opacity=".8" />
    </svg>
  )
}

export default function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()

  // Keep old shared links (/#simulator, /#laboratory …) working.
  useEffect(() => {
    const h = window.location.hash.replace('#', '')
    if (pathname === '/' && h && pathFor(h) !== '/') router.replace(pathFor(h))
  }, [pathname, router])

  const active = (p: string) => (p === '/' ? pathname === '/' : pathname.startsWith(p))
  const current = ROUTES.find(r => active(r.path))
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => { setMenuOpen(false) }, [pathname])

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[var(--bg)] bg-grid">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-[#f5a524] focus:text-[#1a1004]">Skip to content</a>
        <header className="sticky top-0 z-50 h-16 border-b border-[var(--line)] bg-[#04070d]/80 backdrop-blur-xl">
          <div className="max-w-[1680px] mx-auto h-full px-3 md:px-6 flex items-center gap-4">
            <Link href="/" className="focus-ring flex items-center gap-2.5 rounded-lg flex-none" aria-label={`${SITE.name} home`}>
              <Logo />
              <div className="text-left hidden sm:block">
                <div className="font-display text-[14px] font-semibold text-white leading-tight">{SITE.name}</div>
                <div className="text-[10.5px] text-[var(--ink-3)] leading-tight">Thermal–chemical heavy-oil recovery</div>
              </div>
            </Link>
            {/* phones: current page + menu button */}
            <div className="flex-1 md:hidden min-w-0 text-right">
              <span className="text-[13px] font-medium text-white truncate">{current?.label}</span>
            </div>
            <button onClick={() => setMenuOpen(o => !o)} aria-expanded={menuOpen} aria-controls="mobile-menu" aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              className="focus-ring md:hidden w-10 h-10 grid place-items-center rounded-xl border border-[var(--line)] bg-white/[0.03] text-white flex-none">
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>

            <nav className="hidden md:flex flex-1 justify-center" aria-label="Main">
              <div className="relative flex gap-1 p-1 rounded-xl bg-white/[0.03] border border-[var(--line)]">
                {ROUTES.map(r => (
                  <Link key={r.path} href={r.path} aria-current={active(r.path) ? 'page' : undefined}
                    className={`focus-ring relative px-3 md:px-4 py-1.5 rounded-lg text-[12.5px] md:text-[13px] font-medium whitespace-nowrap transition-colors ${active(r.path) ? 'text-white' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'}`}>
                    {active(r.path) && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-lg bg-white/[0.08] border border-[var(--line-strong)]" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                    <span className="relative">{r.label}</span>
                  </Link>
                ))}
              </div>
            </nav>
            <div className="hidden lg:flex items-center gap-1 flex-none">
              <a href={SITE.repo} target="_blank" rel="noopener noreferrer" aria-label="GitHub repository" className="focus-ring w-9 h-9 grid place-items-center rounded-lg text-[var(--ink-3)] hover:text-white hover:bg-white/5"><Github size={16} /></a>
              <a href={SITE.publication} target="_blank" rel="noopener noreferrer" aria-label="Publication on ResearchGate" className="focus-ring w-9 h-9 grid place-items-center rounded-lg text-[var(--ink-3)] hover:text-white hover:bg-white/5"><FileText size={16} /></a>
            </div>
          </div>
          <AnimatePresence>
            {menuOpen && (
              <motion.nav id="mobile-menu" aria-label="Main" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}
                className="md:hidden absolute inset-x-0 top-16 border-b border-[var(--line)] bg-[#04070d]/95 backdrop-blur-xl px-3 pb-4 pt-2">
                {ROUTES.map(r => (
                  <Link key={r.path} href={r.path} aria-current={active(r.path) ? 'page' : undefined}
                    className={`focus-ring flex items-center justify-between px-4 py-3.5 rounded-xl text-[15px] font-medium ${active(r.path) ? 'bg-white/[0.07] text-white' : 'text-[var(--ink-2)]'}`}>
                    {r.label}
                    {active(r.path) && <span className="w-1.5 h-1.5 rounded-full bg-[var(--oil)]" />}
                  </Link>
                ))}
                <div className="flex gap-2 px-2 pt-3">
                  <a href={SITE.repo} target="_blank" rel="noopener noreferrer" className="focus-ring flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[var(--line)] text-[13px] text-[var(--ink-2)]"><Github size={15} /> GitHub</a>
                  <a href={SITE.publication} target="_blank" rel="noopener noreferrer" className="focus-ring flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[var(--line)] text-[13px] text-[var(--ink-2)]"><FileText size={15} /> Thesis</a>
                </div>
              </motion.nav>
            )}
          </AnimatePresence>
        </header>

        <main id="main">{children}</main>

        <footer className="border-t border-[var(--line)] mt-10">
          <div className="max-w-[1680px] mx-auto px-4 md:px-6 py-6 flex flex-col md:flex-row gap-3 md:items-center justify-between text-[12px] text-[var(--ink-3)]">
            <div>{SITE.author.name} · Department of Petroleum Engineering, FUTO · Supervised by {SITE.supervisor}</div>
            <nav aria-label="Footer" className="flex flex-wrap gap-4">
              {ROUTES.map(r => <Link key={r.path} href={r.path} className="focus-ring hover:text-white">{r.label}</Link>)}
            </nav>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  )
}
