const titles = new Map([
  ['/', 'See the context behind the claim'],
  ['/analyze', 'Analyze a claim'],
  ['/categories', 'Distortion categories'],
  ['/how-it-works', 'How it works'],
  ['/about', 'About the project'],
  ['/history', 'Analysis history'],
])

export function pageTitle(pathname, overrides) {
  const path = pathname.replace(/\/+$/, '').toLowerCase() || '/'
  const title = overrides?.get(path) ?? titles.get(path)
    ?? (/^\/results(?:\/[^/]+)?$/.test(path) ? 'Analysis results' : undefined)
    ?? (/^\/admin(?:\/|$)/.test(path) ? findAdminSection(path.slice(7))?.title ?? 'Administration' : undefined)
    ?? 'Page not found'
  return `ContextGuard | ${title}`
}
import { findAdminSection } from '../constants/admin.js'

