import { Suspense, useEffect, useRef, useState } from 'react'
import { ArrowRight, Menu, Moon, ShieldCheck, Sun, X } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ButtonLink } from '../common/ButtonLink.jsx'
import { pageTitle } from '../../utils/pageTitle.js'
import { RouteErrorBoundary } from './RouteErrorBoundary.jsx'

const navigation = [
  ['/how-it-works', 'How it works'],
  ['/categories', 'Distortion types'],
  ['/about', 'About'],
]

function Brand() {
  return (
    <Link className="brand" to="/" aria-label="ContextGuard home">
      <span className="brand__mark"><ShieldCheck size={22} aria-hidden="true" /></span>
      <span>Context<span className="brand__accent">Guard</span></span>
    </Link>
  )
}

function SiteHeader({ dark, toggleTheme }) {
  const [open, setOpen] = useState(false)
  const menuButton = useRef(null)

  function closeOnEscape(event) {
    if (event.key === 'Escape' && open) {
      setOpen(false)
      menuButton.current?.focus()
    }
  }

  return (
    <header className="site-header" onKeyDown={closeOnEscape}>
      <div className="shell header-inner">
        <Brand />
        <div className="header-actions">
          <button className="icon-button" type="button" onClick={toggleTheme} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}>
            {dark ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
          </button>
          <button ref={menuButton} className="icon-button menu-toggle" type="button" onClick={() => setOpen(!open)} aria-controls="site-navigation" aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'}>
            {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>
        <nav id="site-navigation" aria-label="Main navigation" className={`site-nav${open ? ' is-open' : ''}`}>
          {navigation.map(([to, label]) => <NavLink key={to} to={to} end>{label}</NavLink>)}
          <ButtonLink to="/analyze">Analyze claim <ArrowRight size={17} aria-hidden="true" /></ButtonLink>
        </nav>
      </div>
    </header>
  )
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <div><Brand /><p>An explainable context verification project.</p></div>
        <nav aria-label="Footer navigation">
          <NavLink to="/how-it-works" end>Methodology</NavLink>
          <NavLink to="/categories" end>Categories</NavLink>
          <NavLink to="/about" end>About the project</NavLink>
          <NavLink to="/history" end>Analysis history</NavLink>
        </nav>
      </div>
    </footer>
  )
}

function initialTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function RouteFocus({ initialKey }) {
  const { hash, key } = useLocation()
  useEffect(() => {
    if (!hash && key === initialKey.current) return
    const frame = requestAnimationFrame(() => {
      initialKey.current = null
      const anchor = hash && document.getElementById(hash.slice(1))
      const destination = anchor || document.getElementById('main-content')
      destination?.focus({ preventScroll: true })
      if (anchor) anchor.scrollIntoView()
      else window.scrollTo(0, 0)
    })
    return () => cancelAnimationFrame(frame)
  }, [hash, initialKey, key])
  return null
}

export function SiteLayout({ titleOverrides }) {
  const { key, pathname } = useLocation()
  const initialKey = useRef(key)
  const [theme, setTheme] = useState(initialTheme)

  useEffect(() => { document.title = pageTitle(pathname, titleOverrides) }, [pathname, titleOverrides])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('contextguard-theme', theme)
    } catch {
      // The selected theme still applies during this visit.
    }
  }, [theme])

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader key={key} dark={theme === 'dark'} toggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />
      <main id="main-content" tabIndex={-1}>
        <RouteErrorBoundary key={pathname}>
          <Suspense fallback={<p className="shell route-loading" role="status">Loading page…</p>}>
            <Outlet />
            <RouteFocus initialKey={initialKey} />
          </Suspense>
        </RouteErrorBoundary>
      </main>
      <SiteFooter />
    </>
  )
}
