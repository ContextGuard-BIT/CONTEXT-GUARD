import { ArrowRight, LockKeyhole } from 'lucide-react'
import { PageIntro } from '../components/common/PageIntro.jsx'
import { ButtonLink } from '../components/common/ButtonLink.jsx'

export function HistoryPage() {
  return (
    <div className="shell edu-page">
      <PageIntro label="Saved work" title="Analysis history">Return to previous analyses and review their verdicts and sources when saved history is available.</PageIntro>
      <section className="card edu-panel edu-history" aria-labelledby="history-status">
        <span className="icon-tile"><LockKeyhole size={22} aria-hidden="true" /></span>
        <h2 id="history-status">Saved history is unavailable</h2>
        <p>Saved analyses require secure backend storage and an authorized history API. You can still open the analyzer to prepare a new claim.</p>
        <ButtonLink to="/analyze">Go to claim analyzer <ArrowRight size={17} aria-hidden="true" /></ButtonLink>
      </section>
    </div>
  )
}
