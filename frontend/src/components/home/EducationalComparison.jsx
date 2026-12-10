import { useState } from 'react'
import { ArrowDown, ArrowRight, FileText, Layers3, MessageSquareText, ScanLine } from 'lucide-react'
import { categories } from '../../constants/categories.js'

export function HeroComparison() {
  const [showContext, setShowContext] = useState(false)
  return (
    <div className="hero-visual">
      <div className="visual-grid" aria-hidden="true" />
      <div className="comparison">
        <div className="comparison__top">
          <span><Layers3 size={17} aria-hidden="true" /> Claim comparison</span>
          <span className="example-label">Illustrative example</span>
        </div>
        <div className="quote quote--source">
          <p><FileText size={15} aria-hidden="true" /> Original wording</p>
          <blockquote>Walking to class was <mark>associated with</mark> better sleep.</blockquote>
        </div>
        <span className="comparison__connector" aria-hidden="true"><ArrowDown size={15} /></span>
        <div className="quote quote--claim">
          <p><MessageSquareText size={15} aria-hidden="true" /> Shared claim</p>
          <blockquote>Walking to class was <mark>proven to improve</mark> sleep.</blockquote>
        </div>
        <button className="comparison__action" type="button" aria-expanded={showContext} aria-controls="hero-insight" onClick={() => setShowContext(!showContext)}>
          <ScanLine size={17} aria-hidden="true" /> {showContext ? 'Hide explanation' : 'See what changed'}
          <ArrowRight className={showContext ? 'is-rotated' : ''} size={17} aria-hidden="true" />
        </button>
        <p className="comparison__insight" id="hero-insight" hidden={!showContext}>{categories[2].change}</p>
      </div>
    </div>
  )
}

export function CategoryExamples() {
  const [selectedId, setSelectedId] = useState('exaggerated')
  const selected = categories.find(({ id }) => id === selectedId)

  return (
    <div className="category-explorer">
      <div className="category-controls" role="group" aria-label="Choose a distortion category">
        {categories.map(({ id, label, summary }) => (
          <button key={id} className="category-button" type="button" aria-pressed={selectedId === id} aria-controls="category-example" onClick={() => setSelectedId(id)}>
            <span><strong>{label}</strong><small>{summary}</small></span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="card example-panel" id="category-example" aria-live="polite">
        <p className="eyebrow">Illustrative example</p>
        <h3>{selected.label}</h3>
        <dl className="example-pair">
          <div><dt>Original wording</dt><dd>{selected.source}</dd></div>
          <div><dt>Shared claim</dt><dd>{selected.claim}</dd></div>
        </dl>
        <div className="example-note"><strong>What changed</strong><p>{selected.change}</p></div>
      </div>
    </div>
  )
}
