import { CircleAlert, Layers } from 'lucide-react'
import { Link } from 'react-router-dom'
import { categories } from '../../constants/categories.js'
import { CategoryIcon } from '../common/CategoryIcon.jsx'

const uncertainCopy = {
  insufficient_evidence: {
    title: 'Insufficient evidence',
    detail: 'Try narrowing the claim or providing the original source.',
    Icon: CircleAlert,
  },
  conflicting_evidence: {
    title: 'Conflicting evidence',
    detail: 'Try adding the original source or specifying which version of the claim you want to check.',
    Icon: Layers,
  },
}

export function VerdictCard({ categoryId }) {
  const category = categories.find(({ id }) => id === categoryId)
  if (!category) return <UnavailableVerdict />

  return (
    <section className={`card results-card results-verdict results-tone--${category.id}`} aria-label="Distortion category">
      <p className="results-meta-label">Distortion category</p>
      <div className="results-verdict-title">
        <span className="results-verdict-icon"><CategoryIcon category={category.id} /></span>
        <h2>{category.label}</h2>
      </div>
      <p className="results-muted">{category.summary}</p>
    </section>
  )
}

export function UncertainVerdict({ status }) {
  const { title, detail, Icon } = uncertainCopy[status]
  return (
    <section className={`card results-card results-verdict results-tone--${status}`} aria-labelledby="uncertain-heading">
      <p className="results-meta-label">Evidence outcome</p>
      <div className="results-verdict-title">
        <span className="results-verdict-icon"><Icon size={22} aria-hidden="true" /></span>
        <h2 id="uncertain-heading">{title}</h2>
      </div>
      <p className="results-muted">{detail}</p>
      <Link className="results-text-link" to="/analyze">Return to the analyzer</Link>
    </section>
  )
}

export function UnavailableVerdict() {
  return (
    <section className="card results-card results-verdict" aria-labelledby="unavailable-verdict-heading">
      <p className="results-meta-label">Distortion category</p>
      <div className="results-verdict-title">
        <span className="icon-tile"><CircleAlert size={22} aria-hidden="true" /></span>
        <h2 id="unavailable-verdict-heading">Verdict unavailable</h2>
      </div>
      <p className="results-muted">This claim is missing a supported verdict or category.</p>
    </section>
  )
}
