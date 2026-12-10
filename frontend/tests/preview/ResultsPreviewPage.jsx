import { useState } from 'react'
import { AnalysisResultsPage } from '../../src/pages/AnalysisResultsPage.jsx'
import { resolveResultsState } from '../../src/schemas/analysisResponse.js'
import { resultsFixtures } from '../fixtures/analysisResults.js'
import './resultsPreview.css'

export default function ResultsPreviewPage() {
  const [selectedId, setSelectedId] = useState(resultsFixtures[0].id)
  const selected = resultsFixtures.find(({ id }) => id === selectedId)
  return (
    <>
      <section className="shell card results-preview-controls" aria-labelledby="results-preview-heading">
        <div>
          <h2 id="results-preview-heading">Illustrative results preview</h2>
          <p>Test fixtures for interface review. These values and references are illustrative.</p>
        </div>
        <div>
          <label htmlFor="results-preview-case">Preview scenario</label>
          <select id="results-preview-case" value={selected.id} onChange={(event) => setSelectedId(event.target.value)}>
            {resultsFixtures.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
      </section>
      <AnalysisResultsPage key={selected.id} state={resolveResultsState({ lookup: selected.lookup })} />
    </>
  )
}
