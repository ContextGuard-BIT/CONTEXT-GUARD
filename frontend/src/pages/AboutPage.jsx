import { ArrowRight } from 'lucide-react'
import { PageIntro } from '../components/common/PageIntro.jsx'
import { ButtonLink } from '../components/common/ButtonLink.jsx'

const objectives = [
  ['Accept multiple formats', 'Process text, headlines, URLs, and screenshots.'],
  ['Extract factual claims', 'Identify statements, entities, and quantities that can be checked.'],
  ['Discover and assess sources', 'Find relevant source material and assess its credibility.'],
  ['Retrieve evidence', 'Locate passages relevant to each extracted claim.'],
  ['Compare meaning', 'Use transformer-based semantic analysis and inference to compare wording in context.'],
  ['Classify distortions', 'Distinguish preservation and different ways a claim changes its source.'],
  ['Explain results', 'Show relevant passages, limitations, and the basis for the verdict.'],
]

const stack = [
  ['Frontend · implemented', 'React, Vite, JavaScript, React Router, Lucide React, Fetch, and CSS.'],
  ['Backend · proposed', 'FastAPI.'],
  ['Machine learning and NLP · proposed', 'Python, PyTorch, Hugging Face Transformers, spaCy, scikit-learn, BERT, RoBERTa, and DeBERTa.'],
  ['Information retrieval · proposed', 'Sentence-Transformers, DPR where applicable, FAISS, and Brave Search API or Tavily.'],
  ['Input processing · proposed', 'PaddleOCR or Tesseract, Requests, and BeautifulSoup.'],
  ['Database and deployment · proposed', 'PostgreSQL and Docker.'],
]

const applications = [
  ['Journalists', 'Trace quotes and statistics back to their source material.'],
  ['Researchers', 'Study how the public retelling of findings changes over time.'],
  ['Educators', 'Teach source comparison and information literacy.'],
  ['Students', 'Check whether a paraphrase preserves the evidence and its limits.'],
  ['General readers', 'Review a headline or screenshot before sharing.'],
]

export function AboutPage() {
  return (
    <div className="shell edu-page">
      <PageIntro label="About the project" title="ContextGuard"><strong>ContextGuard: An Explainable Deep Learning System for Detecting Context Collapse in Digital Content.</strong></PageIntro>
      <section className="card edu-panel edu-about-lead" aria-labelledby="problem-title">
        <h2 id="problem-title">Why context matters</h2>
        <p>Genuine information can become misleading when a retelling drops a qualification, exaggerates a finding, reverses a decision, or alters a number. A binary true-or-false label can miss which part of the source was changed and how that change affects the meaning.</p>
        <p>ContextGuard is designed to compare claims with relevant source passages and explain the relationship so readers can review the evidence themselves.</p>
      </section>
      <section className="edu-section">
        <h2>Project objectives</h2>
        <dl className="edu-list-grid">
          {objectives.map(([title, description]) => <div key={title}><dt>{title}</dt><dd>{description}</dd></div>)}
        </dl>
      </section>
      <section className="edu-section">
        <h2>Proposed solution and current status</h2>
        <div className="edu-contrast">
          <article><h3>Proposed analysis</h3><p>FastAPI coordinates claim extraction, evidence retrieval, and model inference. The planned verdict combines contextual signals with source passages and an explanation of the finding.</p></article>
          <article><h3>Implemented frontend</h3><p>The interface includes validated claim inputs, educational pages, a results dashboard, and evidence comparison. The dashboard has been tested with illustrative data. Live analysis awaits the FastAPI integration.</p></article>
        </div>
      </section>
      <section className="edu-section">
        <h2>Technology stack</h2>
        <dl className="edu-list-grid">{stack.map(([group, tools]) => <div key={group}><dt>{group}</dt><dd>{tools}</dd></div>)}</dl>
      </section>
      <section className="edu-section">
        <h2>Who it can help</h2>
        <dl className="edu-list-grid">{applications.map(([group, application]) => <div key={group}><dt>{group}</dt><dd>{application}</dd></div>)}</dl>
      </section>
      <section className="edu-section">
        <h2>Design limitations</h2>
        <ul className="edu-reading">
          <li>Verification depends on accessible, relevant evidence. The original source may be hard to confirm and retrieved sources may disagree.</li>
          <li>Image quality and webpage structure can affect how much text the planned extraction pipeline recovers.</li>
          <li>Model judgments can be uncertain, especially where wording is ambiguous or evidence is incomplete.</li>
          <li>Live submission, source retrieval, and saved history depend on backend availability and authorized access.</li>
        </ul>
        <ButtonLink to="/how-it-works">Explore the methodology <ArrowRight size={17} aria-hidden="true" /></ButtonLink>
      </section>
    </div>
  )
}
