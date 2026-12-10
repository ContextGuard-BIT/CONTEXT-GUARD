import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { categories } from '../constants/categories.js'
import { CategoryIcon } from '../components/common/CategoryIcon.jsx'
import { PageIntro } from '../components/common/PageIntro.jsx'
import { ButtonLink } from '../components/common/ButtonLink.jsx'

function ExampleText({ text, focus = [] }) {
  const phrase = focus[0]
  if (!phrase || !text.includes(phrase)) return text
  const start = text.indexOf(phrase)
  return <>{text.slice(0, start)}<mark>{phrase}</mark>{text.slice(start + phrase.length)}</>
}

const contrasts = [
  ['Omission and exaggeration', 'Omission removes a condition or qualification. Exaggeration adds strength or certainty beyond the source. A claim can do both.'],
  ['Exaggeration and contradiction', 'Exaggeration stretches a finding in the same direction. Contradiction reverses or conflicts with what the source says.'],
  ['Numerical distortion and preservation', 'Changing 8% to 80% changes the quantity. Rephrasing a statement while retaining its figures, units, and scope can preserve its meaning.'],
]

export function CategoriesPage() {
  const [index, setIndex] = useState(0)
  const category = categories[index]
  return (
    <div className="shell edu-page">
      <PageIntro label="Context collapse" title="Distortion categories">Compare five ways a claim can preserve or change its source. Each example isolates one kind of change.</PageIntro>
      <div className="edu-explorer">
        <div className="edu-options" role="group" aria-label="Choose a distortion category">
          {categories.map(({ id, label }, position) => (
            <button key={id} type="button" className={`edu-option results-tone--${id}`} aria-pressed={index === position} aria-controls="category-details" onClick={() => setIndex(position)}>
              <span className="results-verdict-icon"><CategoryIcon category={id} size={18} /></span><span>{label}</span><ArrowRight size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
        <section id="category-details" className={`card edu-panel results-tone--${category.id}`} aria-labelledby="category-name">
          <p className="eyebrow">Illustrative educational example</p>
          <h2 id="category-name" aria-live="polite">{category.label}</h2>
          <p>{category.definition}</p>
          <div className="edu-comparison">
            <div><h3>Original statement</h3><blockquote><ExampleText text={category.source} focus={category.sourceFocus} /></blockquote></div>
            <div><h3>Submitted claim</h3><blockquote><ExampleText text={category.claim} focus={category.claimFocus} /></blockquote></div>
          </div>
          <div className="edu-change"><h3>What changed</h3><p>{category.change}</p></div>
          <dl className="edu-fields">
            <div><dt>Common characteristics</dt><dd>{category.characteristics}</dd></div>
            <div><dt>When to use this distinction</dt><dd>{category.use}</dd></div>
          </dl>
          <ButtonLink to={`/analyze?example=${category.id}`}>Open example in analyzer <ArrowRight size={17} aria-hidden="true" /></ButtonLink>
        </section>
      </div>
      <section className="edu-section">
        <h2>How the categories differ</h2>
        <div className="edu-contrast">
          {contrasts.map(([title, text]) => <article key={title}><h3>{title}</h3><p>{text}</p></article>)}
        </div>
      </section>
    </div>
  )
}
