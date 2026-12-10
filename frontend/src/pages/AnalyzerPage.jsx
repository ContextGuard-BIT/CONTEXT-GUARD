import { ArrowRight, CircleHelp, ShieldCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnalyzerForm } from '../components/analyzer/AnalyzerForm.jsx'
import { findEducationalExample } from '../constants/categories.js'
import '../styles/analyzer.css'

export function AnalyzerPage() {
  const [query] = useSearchParams()
  const example = findEducationalExample(query.get('example'))
  return (
    <div className="shell analyzer">
      <header className="analyzer-heading">
        <h1>Analyze a claim</h1>
        <p>Enter the wording you saw, or share a link or screenshot. Add the original source if you have it.</p>
      </header>
      <div className="analyzer-layout">
        <AnalyzerForm key={example?.id} example={example} />
        <aside className="card analyzer-guide" aria-labelledby="analyzer-guide-title">
          <div className="analyzer-guide-intro">
            <h2 id="analyzer-guide-title">Before you analyze</h2>
            <p>Keep dates, figures, and qualifiers exactly as they appear so the wording can be compared in context.</p>
          </div>
          <details className="analyzer-help">
            <summary><CircleHelp size={17} aria-hidden="true" /> What counts as an original source?</summary>
            <p>Use the material the claim refers to, such as the full interview from which a quote was taken or the report behind a statistic.</p>
          </details>
          <div className="analyzer-privacy">
            <ShieldCheck size={20} aria-hidden="true" />
            <div><h3>Draft privacy</h3><p>Drafts stay in this page during your visit. Crop private details out of screenshots before submitting them for analysis.</p></div>
          </div>
          <Link className="analyzer-guide-link" to="/#examples">Explore educational examples <ArrowRight size={16} aria-hidden="true" /></Link>
        </aside>
      </div>
    </div>
  )
}
