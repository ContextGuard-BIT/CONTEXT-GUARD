import { useParams } from 'react-router-dom'
import { findAdminSection } from '../../constants/admin.js'
import { resolveAdminAccess } from '../../services/adminService.js'
import { AdminLayout } from '../../components/admin/AdminLayout.jsx'
import { AdminAccessState, AdminEmptyState } from '../../components/admin/AdminStates.jsx'

export function AdminRoute() {
  const params = useParams()
  const section = findAdminSection(params['*'])
  return (
    <AdminLayout base="/admin" section={section}>
      {section ? <AdminAccessState state={resolveAdminAccess()} /> :
        <AdminEmptyState title="Section not found">Select an administration section to continue.</AdminEmptyState>}
    </AdminLayout>
  )
}
