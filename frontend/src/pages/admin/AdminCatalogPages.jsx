import { useRef, useState } from 'react'
import { AdminDataTable, AdminFields } from '../../components/admin/AdminDataTable.jsx'
import { AdminDialog, ConfirmationDialog } from '../../components/admin/AdminDialog.jsx'
import { ClassDistributionChart } from '../../components/admin/AdminCharts.jsx'
import { validateAdminDraft } from '../../utils/adminPresentation.js'

const sourceFields = [
  ['id', 'Source ID'], ['title', 'Title'], ['publisher', 'Publisher'], ['domain', 'Domain'], ['url', 'Source URL', 'url'],
  ['published_on', 'Publication date', 'date'], ['type', 'Source type'], ['provenance', 'Provenance', 'status'],
  ['verification', 'Verification', 'status'], ['credibility', 'Credibility assessment'], ['inclusion', 'Corpus inclusion', 'status'],
  ['indexing', 'Indexing status', 'status'], ['added_at', 'Date added', 'time'],
]
const datasetFields = [
  ['id', 'Dataset ID'], ['name', 'Dataset'], ['description', 'Description'], ['version', 'Version'], ['format', 'File format'],
  ['record_count', 'Records'], ['train_count', 'Training samples'], ['validation_count', 'Validation samples'],
  ['test_count', 'Testing samples'], ['uploaded_at', 'Uploaded', 'time'], ['validation', 'Validation', 'status'],
]
const modelFields = [
  ['id', 'Model ID'], ['name', 'Model'], ['architecture', 'Architecture'], ['version', 'Version'], ['description', 'Description'],
  ['dataset_version', 'Training dataset version'], ['training', 'Training status', 'status'], ['created_at', 'Created', 'time'],
  ['evaluation', 'Evaluation status', 'status'], ['deployment', 'Deployment status', 'status'], ['active', 'Active model'],
]
const logFields = [
  ['id', 'Log ID'], ['timestamp', 'Timestamp', 'time'], ['event_type', 'Event type'], ['severity', 'Severity', 'status'],
  ['component', 'Component'], ['analysis_id', 'Analysis ID'], ['status', 'Status', 'status'], ['public_message', 'Message'],
]
const columns = (fields, keys) => keys.map((key) => fields.find(([name]) => name === key))

function PrepareRecord({ kind, record, onClose }) {
  const [issues, setIssues] = useState({})
  const [checked, setChecked] = useState(false)
  const source = kind === 'source'
  const title = source ? record ? 'Prepare source metadata update' : 'Prepare a source' : 'Prepare dataset upload'

  function validate(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const file = data.get('file')
    const values = {
      name: String(data.get('name') ?? ''), url: String(data.get('url') ?? ''),
      version: String(data.get('version') ?? ''), file: file?.name ? file : undefined,
    }
    const result = validateAdminDraft(kind, values, { editing: Boolean(record) })
    setIssues(result)
    setChecked(!Object.keys(result).length)
    const [firstIssue] = Object.keys(result)
    if (firstIssue) {
      const form = event.currentTarget
      requestAnimationFrame(() => form.elements.namedItem(firstIssue)?.focus())
    }
  }

  function field(key, label, props) {
    return (
      <div className="admin-field">
        <label htmlFor={`admin-draft-${key}`}>{label}</label>
        <input {...props} id={`admin-draft-${key}`} name={key} aria-invalid={Boolean(issues[key])} aria-describedby={issues[key] ? `admin-error-${key}` : undefined} />
        {issues[key] && <p className="admin-error" role="alert" id={`admin-error-${key}`}>{issues[key]}</p>}
      </div>
    )
  }

  return (
    <AdminDialog title={title} onClose={onClose}>
      <p className="admin-muted">Drafts are checked locally. Saving and uploads require an authorized backend.</p>
      <form className="admin-form" noValidate onSubmit={validate} onChange={() => setChecked(false)}>
        {field('name', source ? 'Source title' : 'Dataset name', { defaultValue: record?.title, required: true })}
        {source ? <>
          {field('url', 'Source URL', { type: 'url', defaultValue: record?.url })}
          {field('publisher', 'Publisher', { defaultValue: record?.publisher })}
          {field('type', 'Source type', { defaultValue: record?.type })}
          {field('published', 'Publication date', { type: 'date', defaultValue: record?.published_on?.slice(0, 10) })}
        </> : <>
          {field('version', 'Dataset version', { required: true })}
          <div className="admin-field"><label htmlFor="admin-dataset-description">Description</label><textarea id="admin-dataset-description" name="description" rows={3} /></div>
        </>}
        {field('file', source ? 'Reference document · PDF or TXT' : 'Dataset file · CSV, JSON or JSONL', { type: 'file', accept: source ? '.pdf,.txt' : '.csv,.json,.jsonl', required: !source })}
        <div className="admin-actions">
          <button type="submit" className="button button--primary">Check draft</button>
          <button type="button" className="admin-button" disabled>{source ? 'Save source' : 'Upload dataset'}</button>
        </div>
        {checked && <p role="status" className="admin-muted">Draft fields are valid for the preview. Nothing was sent.</p>}
      </form>
    </AdminDialog>
  )
}

function CatalogPage({ kind, rows, title, fields, keys, filterBy, intro }) {
  const [modal, setModal] = useState(null)
  const trigger = useRef(null)
  function openFrom(button, next) {
    trigger.current = button
    setModal(next)
  }
  function close() {
    setModal(null)
    trigger.current?.focus()
  }
  const record = modal?.record
  return (
    <>
      {intro && <p className="admin-callout">{intro}</p>}
      <div className="admin-actions admin-toolbar">
        {kind === 'source' && <button className="button button--primary" onClick={(event) => openFrom(event.currentTarget, { mode: 'draft' })} type="button">Prepare source</button>}
        {kind === 'dataset' && <button className="button button--primary" onClick={(event) => openFrom(event.currentTarget, { mode: 'draft' })} type="button">Prepare dataset upload</button>}
        {kind === 'model' && <>
          <button className="admin-button" onClick={(event) => openFrom(event.currentTarget, { mode: 'compare' })} type="button" disabled={rows.length < 2}>Compare versions</button>
          <button className="button button--primary" onClick={(event) => openFrom(event.currentTarget, { mode: 'training' })} type="button">Review training request</button>
        </>}
      </div>
      <AdminDataTable title={title} rows={rows} columns={columns(fields, keys)} filterBy={filterBy}
        onDetails={(item, button) => openFrom(button, { mode: 'details', record: item })} />
      {modal?.mode === 'draft' && <PrepareRecord kind={kind} record={record} onClose={close} />}
      {modal?.mode === 'remove' && <ConfirmationDialog title={`Review ${kind} removal`} action={`Remove ${kind}`} onClose={close}>Removal would affect the record {record.title || record.name || record.id}.</ConfirmationDialog>}
      {modal?.mode === 'training' && <ConfirmationDialog title="Review training request" action="Request training" onClose={close}>An authorized training job needs a confirmed model configuration and dataset version.</ConfirmationDialog>}
      {modal?.mode === 'activate' && <ConfirmationDialog title="Review model activation" action="Activate model" onClose={close}>The backend must verify the model evaluation and deployment before changing the active version.</ConfirmationDialog>}
      {modal?.mode === 'compare' && <CompareVersions rows={rows} onClose={close} />}
      {modal?.mode === 'details' && (
        <AdminDialog title={record.title || record.name || record.event_type || record.id} onClose={close}>
          <AdminFields values={record} fields={fields} />
          {kind === 'dataset' && <ClassDistributionChart values={record.distribution} title="Dataset label distribution" />}
          <div className="admin-actions">
            {kind === 'source' && <button type="button" className="admin-button" onClick={() => setModal({ mode: 'draft', record })}>Prepare metadata update</button>}
            {['source', 'dataset'].includes(kind) && <button type="button" className="admin-button" onClick={() => setModal({ mode: 'remove', record })}>Review removal</button>}
            {kind === 'model' && record.evaluation === 'evaluated' && record.active === false &&
              <button type="button" className="admin-button" onClick={() => setModal({ mode: 'activate', record })}>Review activation</button>}
          </div>
        </AdminDialog>
      )}
    </>
  )
}

function CompareVersions({ rows, onClose }) {
  const [left, setLeft] = useState(rows[0].id)
  const [right, setRight] = useState(rows[1].id)
  return (
    <AdminDialog title="Compare model metadata" onClose={onClose}>
      <div className="admin-pair">
        {[[left, setLeft], [right, setRight]].map(([selected, choose], index) => (
          <div className="admin-field" key={index}>
            <label htmlFor={`admin-model-${index}`}>Model version {index + 1}</label>
            <select id={`admin-model-${index}`} value={selected} onChange={(event) => choose(event.target.value)}>
              {rows.map((row) => <option key={row.id} value={row.id} disabled={row.id === (index === 0 ? right : left)}>{row.name ?? row.id} {row.version}</option>)}
            </select>
            <AdminFields values={rows.find(({ id }) => id === selected)} fields={columns(modelFields, ['architecture', 'dataset_version', 'training', 'evaluation', 'deployment', 'active'])} />
          </div>
        ))}
      </div>
    </AdminDialog>
  )
}

export function TrustedSourcesPage({ data }) {
  return <CatalogPage kind="source" rows={data.items} title="Source records" fields={sourceFields} keys={['title', 'publisher', 'domain', 'provenance', 'verification', 'inclusion', 'indexing']} filterBy={[[ 'verification', 'Verification'], ['indexing', 'Indexing']]}
    intro="Corpus inclusion indicates eligibility for retrieval. Assess evidence from each passage on its own merits." />
}

export function DatasetsPage({ data }) {
  return <CatalogPage kind="dataset" rows={data.items} title="Dataset versions" fields={datasetFields} keys={['name', 'version', 'format', 'record_count', 'validation']} filterBy={[[ 'format', 'File format'], ['validation', 'Validation']]} />
}

export function ModelsPage({ data }) {
  return <CatalogPage kind="model" rows={data.items} title="Model versions" fields={modelFields} keys={['name', 'architecture', 'version', 'training', 'evaluation', 'deployment', 'active']} filterBy={[[ 'architecture', 'Architecture'], ['training', 'Training']]}
    intro="BERT, RoBERTa, and DeBERTa are proposed architectures. The registry displays only versions supplied to this view." />
}

export function LogsPage({ data }) {
  return <CatalogPage kind="log" rows={data.items} title="Operational events" fields={logFields} keys={['timestamp', 'event_type', 'severity', 'component', 'status']} filterBy={[[ 'severity', 'Severity'], ['component', 'Component'], ['status', 'Status']]}
    intro="Only the backend’s redacted public event fields belong in this view." />
}
