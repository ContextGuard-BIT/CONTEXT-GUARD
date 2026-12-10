import { lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import { SiteLayout } from './components/layout/SiteLayout.jsx'
import { HomePage } from './pages/HomePage.jsx'
import { AvailabilityPage } from './pages/AvailabilityPage.jsx'
import { AnalyzerPage } from './pages/AnalyzerPage.jsx'
import { AnalysisSession } from './contexts/AnalysisSession.jsx'
import { adminSections } from './constants/admin.js'

const AnalysisResultsRoute = lazy(() => import('./pages/AnalysisResultsPage.jsx').then((module) => ({ default: module.AnalysisResultsRoute })))
const CategoriesPage = lazy(() => import('./pages/CategoriesPage.jsx').then((module) => ({ default: module.CategoriesPage })))
const HowItWorksPage = lazy(() => import('./pages/HowItWorksPage.jsx').then((module) => ({ default: module.HowItWorksPage })))
const AboutPage = lazy(() => import('./pages/AboutPage.jsx').then((module) => ({ default: module.AboutPage })))
const HistoryPage = lazy(() => import('./pages/HistoryPage.jsx').then((module) => ({ default: module.HistoryPage })))
const AdminRoute = lazy(() => import('./pages/admin/AdminRoute.jsx').then((module) => ({ default: module.AdminRoute })))

const ResultsPreviewPage = import.meta.env.CONTEXTGUARD_DEV_SERVER && import.meta.env.DEV && import.meta.env.MODE === 'results-preview'
  ? lazy(() => import('../tests/preview/ResultsPreviewPage.jsx'))
  : null
const AdminPreviewPage = import.meta.env.CONTEXTGUARD_DEV_SERVER && import.meta.env.DEV && import.meta.env.MODE === 'admin-preview'
  ? lazy(() => import('../tests/preview/AdminPreviewPage.jsx'))
  : null
const titleOverrides = ResultsPreviewPage ? new Map([['/dev/results', 'Illustrative results preview']])
  : AdminPreviewPage ? new Map(adminSections.map(({ path, title }) => [path ? `/dev/admin/${path}` : '/dev/admin', `${title} preview`])) : undefined

export default function App() {
  return (
    <AnalysisSession>
      <Routes>
        <Route element={<SiteLayout titleOverrides={titleOverrides} />}>
          <Route index element={<HomePage />} />
          <Route path="analyze" element={<AnalyzerPage />} />
          <Route path="results/:analysisId?" element={<AnalysisResultsRoute />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="how-it-works" element={<HowItWorksPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="history" element={<HistoryPage />} />
          {ResultsPreviewPage && <Route path="dev/results" element={<ResultsPreviewPage />} />}
          {AdminPreviewPage && <Route path="dev/admin/*" element={<AdminPreviewPage />} />}
          <Route path="admin/*" element={<AdminRoute />} />
          <Route path="*" element={<AvailabilityPage title="Page not found" description="Check the address or return to the ContextGuard homepage." next="/" missing />} />
        </Route>
      </Routes>
    </AnalysisSession>
  )
}
