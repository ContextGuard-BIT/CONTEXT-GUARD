import { useRef, useState } from 'react'
import { ArrowDown, ArrowRight, Database, Monitor, Server } from 'lucide-react'
import { pipelineStages } from '../constants/pipeline.js'
import { PageIntro } from '../components/common/PageIntro.jsx'
import { ButtonLink } from '../components/common/ButtonLink.jsx'

const glossary = [
  ['OCR', 'Optical character recognition extracts readable characters from a screenshot or image.'],
  ['Named Entity Recognition', 'Identifies names and other structured mentions in text, such as organizations and locations.'],
  ['Query expansion', 'Adds related wording to a search query to help find relevant sources.'],
  ['Sentence embeddings', 'Numeric vectors that represent aspects of a sentence’s meaning so it can be compared with other text.'],
  ['Semantic similarity', 'Measures how closely two pieces of text align in meaning. Similar wording can still hide a change in scope or numbers.'],
  ['FAISS', 'A library for finding nearby vectors in an index, used here to retrieve passages for review.'],
  ['BERT', 'A transformer model that represents text using the words that surround it.'],
  ['RoBERTa', 'A BERT-based model trained with a revised pretraining approach.'],
  ['DeBERTa', 'A transformer model that represents word content and relative position separately.'],
  ['Natural Language Inference', 'Estimates whether a source passage supports a claim, conflicts with it, or leaves it unresolved.'],
  ['Entailment', 'The passage provides enough information to support the claim.'],
  ['Neutrality', 'The passage leaves the claim unresolved.'],
  ['Contradiction', 'The passage conflicts with the claim.'],
  ['Feature fusion', 'Combines separate semantic, numerical, and linguistic signals for the classifier.'],
  ['Context Collapse Score', 'A planned backend score from 0 for full contextual fidelity to 100 for maximum context collapse.'],
  ['Model confidence', 'The model’s confidence in its category assignment. Verifying factual truth requires reviewing the evidence.'],
]

function PipelineExplorer() {
  const [selected, setSelected] = useState(0)
  const details = useRef(null)
  const stage = pipelineStages[selected]
  function selectStage(index) {
    setSelected(index)
    if (matchMedia('(max-width: 47rem)').matches) {
      details.current?.focus({ preventScroll: true })
      details.current?.scrollIntoView({ block: 'start' })
    }
  }
  return (
    <div className="edu-explorer edu-pipeline">
      <ol className="edu-options" aria-label="Pipeline stages">
        {pipelineStages.map(({ title }, index) => (
          <li key={title}><button type="button" className="edu-option" aria-pressed={selected === index} aria-controls="stage-details" onClick={() => selectStage(index)}>
            <span className="edu-step-number">{String(index + 1).padStart(2, '0')}</span><span>{title}</span>
          </button></li>
        ))}
      </ol>
      <section className="card edu-panel edu-stage" id="stage-details" ref={details} tabIndex={-1} aria-labelledby="stage-name">
        <p className="eyebrow">Stage {selected + 1} of {pipelineStages.length}</p>
        <h2 id="stage-name" aria-live="polite">{stage.title}</h2>
        <p>{stage.purpose}</p>
        <dl className="edu-fields">
          <div><dt>Expected input</dt><dd>{stage.input}</dd></div>
          <div><dt>Expected output</dt><dd>{stage.output}</dd></div>
          <div><dt>Relevant technologies</dt><dd>{stage.tools}</dd></div>
          <div><dt>Handoff</dt><dd>{stage.next}</dd></div>
        </dl>
        <div className="edu-stage-controls">
          <button type="button" className="edu-secondary" disabled={!selected} onClick={() => setSelected(selected - 1)}>Previous stage</button>
          <button type="button" className="edu-secondary" disabled={selected === pipelineStages.length - 1} onClick={() => setSelected(selected + 1)}>Next stage <ArrowRight size={16} aria-hidden="true" /></button>
        </div>
      </section>
    </div>
  )
}

function Architecture() {
  return (
    <section className="edu-section" aria-labelledby="architecture-title">
      <h2 id="architecture-title">Proposed architecture</h2>
      <div className="edu-architecture">
        <article className="card edu-architecture-node"><Monitor size={23} aria-hidden="true" /><h3>React frontend</h3><p>Sends the selected input and optional source URL to FastAPI and renders the structured response. Service access goes through FastAPI.</p></article>
        <div className="edu-connector"><ArrowDown size={18} aria-hidden="true" /><span>Request and structured response</span></div>
        <article className="card edu-architecture-node"><Server size={23} aria-hidden="true" /><h3>FastAPI backend</h3><p>Coordinates input processing, source discovery, evidence retrieval, and model inference.</p></article>
        <div className="edu-connector"><ArrowDown size={18} aria-hidden="true" /><span>Backend-coordinated processing and storage</span></div>
        <div className="edu-architecture-services">
          <div><h3>OCR and input processing</h3><p>Extracts and normalizes text from the submitted format.</p></div>
          <div><h3>Retrieval pipeline</h3><p>Discovers sources, assesses them, and retrieves relevant passages.</p></div>
          <div><h3>ML and NLP modules</h3><p>Extract claims, compare evidence, and prepare contextual assessments.</p></div>
          <div><h3><Database size={16} aria-hidden="true" /> PostgreSQL</h3><p>Provides planned backend storage for analysis records and related metadata.</p></div>
        </div>
      </div>
    </section>
  )
}

export function HowItWorksPage() {
  return (
    <div className="shell edu-page">
      <PageIntro label="Methodology" title="How it works">Explore the proposed path from a submitted claim to a verdict that explains what the evidence supports.</PageIntro>
      <PipelineExplorer />
      <Architecture />
      <section className="edu-section" aria-labelledby="interpretation-title">
        <h2 id="interpretation-title">Reading a result responsibly</h2>
        <ul className="edu-reading">
          <li>Read model confidence as confidence in the category assignment. Check the evidence before drawing a factual conclusion.</li>
          <li>Credibility concerns the source. Relevance concerns the passage’s relationship to the claim.</li>
          <li>Use semantic similarity alongside the evidence. Similar sentences can differ in scope, certainty, or numbers.</li>
          <li>Insufficient or conflicting evidence can leave the verdict unresolved.</li>
          <li>Treat a related passage as supporting context until the original source is confirmed.</li>
        </ul>
      </section>
      <section className="edu-section" aria-labelledby="glossary-title">
        <h2 id="glossary-title">Technical glossary</h2>
        <div className="edu-glossary">
          {glossary.map(([term, detail]) => <details className="card" key={term}><summary>{term}</summary><p>{detail}</p></details>)}
        </div>
      </section>
      <div className="edu-section"><ButtonLink to="/analyze">Go to claim analyzer <ArrowRight size={17} aria-hidden="true" /></ButtonLink></div>
    </div>
  )
}
