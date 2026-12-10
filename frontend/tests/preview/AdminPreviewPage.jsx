import { useParams } from 'react-router-dom'
import { AdminLayout } from '../../src/components/admin/AdminLayout.jsx'
import { AdminEmptyState } from '../../src/components/admin/AdminStates.jsx'
import { findAdminSection } from '../../src/constants/admin.js'
import { DatasetsPage, LogsPage, ModelsPage, TrustedSourcesPage } from '../../src/pages/admin/AdminCatalogPages.jsx'
import { ModelEvaluationPage, RetrievalEvaluationPage } from '../../src/pages/admin/AdminEvaluationPages.jsx'
import { AdminDashboard, AdminSettingsPage } from '../../src/pages/admin/AdminOverviewPages.jsx'
import { normalizeAdminSection } from '../../src/schemas/adminResponse.js'
import { adminPreviewData } from '../fixtures/adminPreviewData.js'

const screens = {
  overview: AdminDashboard, sources: TrustedSourcesPage, datasets: DatasetsPage, models: ModelsPage,
  evaluation: ModelEvaluationPage, retrieval: RetrievalEvaluationPage, logs: LogsPage, settings: AdminSettingsPage,
}

export default function AdminPreviewPage() {
  const section = findAdminSection(useParams()['*'])
  const Screen = screens[section?.id]
  return (
    <AdminLayout base="/dev/admin" section={section} label="Illustrative admin preview"
      notice="Fictional records and metrics for interface review. Administrative access and operations are unavailable.">
      {Screen ? <Screen key={section.id} data={normalizeAdminSection(section.id, adminPreviewData[section.id])} />
        : <AdminEmptyState title="Section unavailable">Choose an administrative section from the navigation.</AdminEmptyState>}
    </AdminLayout>
  )
}
