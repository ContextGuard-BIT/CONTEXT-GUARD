import { useState } from 'react'
import { ArrowRight, BookOpenCheck, Files, ScanSearch, Split } from 'lucide-react'
import { pipelineStages } from '../../constants/pipeline.js'

const steps = [
  { title: 'Extract the claim', Icon: Files, summary: 'Turn submitted content into a factual statement.', stages: [1, 2] },
  { title: 'Locate the context', Icon: ScanSearch, summary: 'Find passages that speak to the claim.', stages: [3, 5] },
  { title: 'Compare the wording', Icon: Split, summary: 'Check changes in meaning, scope, and quantities.', stages: [6, 7] },
  { title: 'Explain the finding', Icon: BookOpenCheck, summary: 'Connect each finding to its evidence.', stages: [8, 9] },
]

export function PipelineOverview() {
  const [active, setActive] = useState(0)

  return (
    <div className="pipeline">
      <ol className="pipeline__steps" aria-label="Verification steps">
        {steps.map(({ title, Icon, summary }, index) => (
          <li key={title}>
            <button className="pipeline-step" type="button" aria-pressed={active === index} aria-controls="pipeline-details" onClick={() => setActive(index)}>
              <span className="pipeline-step__top"><Icon size={22} aria-hidden="true" /><span>0{index + 1}</span></span>
              <strong>{title}</strong>
              <span>{summary}</span>
            </button>
            {index < steps.length - 1 && <ArrowRight className="step-arrow" size={14} aria-hidden="true" />}
          </li>
        ))}
      </ol>
      <div id="pipeline-details" className="pipeline__detail" aria-live="polite">
        <strong>{steps[active].title}</strong>
        <p>{steps[active].stages.map((index) => pipelineStages[index].purpose).join(' ')}</p>
      </div>
    </div>
  )
}
