import { Boxes, Gauge, Server } from 'lucide-react'
import { capabilityLabels, serviceLabels } from '../../constants/admin.js'
import { formatAnalysisDate } from '../../utils/resultFormatting.js'
import { AdminFields, ServiceStatus } from '../../components/admin/AdminDataTable.jsx'
import { AdminMetricCards, ClassDistributionChart } from '../../components/admin/AdminCharts.jsx'

function Capabilities({ values, names }) {
  return <dl className="admin-services">
    {Object.entries(names).map(([id, name]) => <div key={id}><dt>{name}</dt><dd><ServiceStatus value={values?.[id]} /></dd></div>)}
  </dl>
}

export function AdminDashboard({ data }) {
  return (
    <>
      <div className="card admin-overview-banner">
        <div><div className="admin-section-label"><Gauge size={19} aria-hidden="true" /> Operations summary</div>
          <p>Latest reported activity and the versions serving the analysis workflow.</p>
        </div>
        <div><span>Last system update</span><strong>{data.updated_at ? formatAnalysisDate(data.updated_at) : 'Unavailable'}</strong></div>
      </div>
      <AdminMetricCards metrics={[
        ['Total analyses', data.analyses_total], ['Completed', data.analyses_completed],
        ['Failed', data.analyses_failed], ['Pending', data.analyses_pending],
        ['Trusted sources', data.source_count], ['Datasets', data.dataset_count],
      ]} />
      <div className="admin-overview-grid">
        <ClassDistributionChart title="Analysis outcomes" values={data.distribution} uncertain={data.uncertain ?? {}} />
        <div className="admin-stack">
          <section className="card admin-panel">
            <div className="admin-panel-title"><Boxes size={19} aria-hidden="true" /><h2>Active versions</h2></div>
            <AdminFields values={data} fields={[['active_model', 'Active model version'], ['index_status', 'FAISS index status', 'status']]} />
          </section>
          <section className="card admin-panel">
            <div className="admin-panel-title"><Server size={19} aria-hidden="true" /><h2>Service availability</h2></div>
            <p className="admin-muted">Individual service states are reported separately from API reachability.</p>
            <Capabilities values={data.services} names={serviceLabels} />
          </section>
        </div>
      </div>
    </>
  )
}

export function AdminSettingsPage({ data }) {
  const formatted = {
    ...data,
    input_formats: data.input_formats?.length ? data.input_formats.join(', ') : undefined,
    upload_file_types: data.upload_file_types?.length ? data.upload_file_types.join(', ') : undefined,
    upload_max_bytes: data.upload_max_bytes === undefined ? undefined : `${data.upload_max_bytes.toLocaleString()} bytes`,
  }
  return (
    <div className="admin-pair">
      <section className="card admin-panel">
        <h2>API and input limits</h2>
        <AdminFields values={formatted} fields={[
          ['api_version', 'API version'], ['input_formats', 'Supported inputs'], ['upload_max_bytes', 'Maximum upload'],
          ['upload_file_types', 'Accepted upload types'], ['index_status', 'Index status', 'status'],
        ]} />
      </section>
      <section className="card admin-panel">
        <h2>Reported capabilities</h2>
        <p className="admin-muted">Availability describes backend features. Administrative permissions are checked separately.</p>
        <Capabilities values={data.capabilities} names={capabilityLabels} />
      </section>
    </div>
  )
}
