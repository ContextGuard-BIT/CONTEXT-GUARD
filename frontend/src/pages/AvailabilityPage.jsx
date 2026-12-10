import { ArrowLeft, FileSearch } from 'lucide-react'
import { ButtonLink } from '../components/common/ButtonLink.jsx'

const labels = {
  '/': 'Back to homepage',
  '/analyze': 'Go to analyzer',
  '/#examples': 'Explore examples',
  '/#pipeline': 'View the pipeline',
  '/#applications': 'Explore applications',
}

export function AvailabilityPage({ title, description, next, missing }) {
  return (
    <section className="shell availability">
      <div className="card availability__card">
        <div className="icon-tile"><FileSearch aria-hidden="true" /></div>
        <p className="eyebrow">{missing ? '404' : 'Availability'}</p>
        <h1>{title}</h1>
        <p>{description}</p>
        <ButtonLink to={next}><ArrowLeft size={17} aria-hidden="true" />{labels[next]}</ButtonLink>
      </div>
    </section>
  )
}
