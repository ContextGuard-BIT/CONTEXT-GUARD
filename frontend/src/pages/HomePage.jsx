import {
  ArrowDown, ArrowRight, BookOpen, Braces, FileText, GraduationCap, Image,
  Link2, ListChecks, MessageSquareText, Newspaper, ScanSearch, Type,
} from 'lucide-react'
import { ButtonLink } from '../components/common/ButtonLink.jsx'
import { CategoryExamples, HeroComparison } from '../components/home/EducationalComparison.jsx'
import { PipelineOverview } from '../components/home/PipelineOverview.jsx'

const formats = [
  { Icon: FileText, title: 'Plain text', text: 'A post, quote, or excerpt.' },
  { Icon: Newspaper, title: 'Headline', text: 'The title that caught your eye.' },
  { Icon: Link2, title: 'URL', text: 'A link to the page you saw.' },
  { Icon: Image, title: 'Screenshot', text: 'An image of text, a post, or a headline.' },
]

const features = [
  { Icon: ScanSearch, title: 'Trace the evidence', text: 'See the relevant passages and where they came from.' },
  { Icon: ListChecks, title: 'Understand what changed', text: 'Inspect the wording, conditions, and numbers behind each explanation.' },
  { Icon: MessageSquareText, title: 'Recognize uncertainty', text: 'See when evidence is limited or when sources disagree.' },
]

const audiences = [
  { Icon: Newspaper, title: 'Journalism', text: 'Trace a reported quote to its original wording.' },
  { Icon: Braces, title: 'Research', text: 'Study how findings change as they circulate.' },
  { Icon: GraduationCap, title: 'Education', text: 'Teach source comparison and media literacy.' },
  { Icon: BookOpen, title: 'Everyday reading', text: 'Check a screenshot or headline before sharing it.' },
]

function SectionIntro({ label, title, children }) {
  return <div className="section-intro"><p className="eyebrow">{label}</p><h2>{title}</h2>{children && <p>{children}</p>}</div>
}

export function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="shell hero__layout">
          <div className="hero__copy">
            <p className="eyebrow hero__eyebrow"><span aria-hidden="true" /> Source context verification</p>
            <h1>See the context behind <em>the claim.</em></h1>
            <p className="hero__description">ContextGuard compares digital claims with their source material to explain what stayed faithful, what changed, and what the evidence can tell us.</p>
            <div className="hero__actions">
              <ButtonLink to="/analyze">Analyze claim <ArrowRight size={18} aria-hidden="true" /></ButtonLink>
              <ButtonLink to="/#examples" variant="outline">Explore examples <ArrowDown size={16} aria-hidden="true" /></ButtonLink>
            </div>
          </div>
          <HeroComparison />
        </div>
      </section>

      <section className="formats">
        <div className="shell formats__layout">
          <h2>Supported input formats</h2>
          <ul className="format-list">
            {formats.map(({ Icon, title, text }) => (
              <li key={title}><Icon size={21} aria-hidden="true" /><div><strong>{title}</strong><p>{text}</p></div></li>
            ))}
          </ul>
        </div>
      </section>

      <section id="examples" tabIndex={-1} className="section shell">
        <SectionIntro label="Context collapse" title="Small edits can change a story.">
          Context collapse happens when content is removed from the conditions, qualifications, or evidence that gave it meaning. Explore how five different source-to-claim comparisons work.
        </SectionIntro>
        <CategoryExamples />
      </section>

      <section id="pipeline" tabIndex={-1} className="section section--tinted">
        <div className="shell">
          <SectionIntro label="Verification pipeline" title="From claim to explanation.">
            Follow the planned analysis pipeline and see what each step contributes.
          </SectionIntro>
          <PipelineOverview />
        </div>
      </section>

      <section className="section shell">
        <SectionIntro label="Result design" title="See the reasoning behind the finding." />
        <div className="feature-grid">
          {features.map(({ Icon, title, text }) => (
            <article key={title} className="card feature"><span className="icon-tile"><Icon size={22} aria-hidden="true" /></span><h3>{title}</h3><p>{text}</p></article>
          ))}
        </div>
      </section>

      <section id="applications" tabIndex={-1} className="section section--tinted">
        <div className="shell applications">
          <SectionIntro label="Applications" title="Bring the source back into view." />
          <ul className="audience-list">
            {audiences.map(({ Icon, title, text }) => (
              <li key={title}><Icon size={21} aria-hidden="true" /><div><h3>{title}</h3><p>{text}</p></div></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="shell closing">
        <div className="closing__inner">
          <div><Type size={24} aria-hidden="true" /><h2>Have a claim in mind?</h2></div>
          <ButtonLink to="/analyze">Go to claim analyzer <ArrowRight size={18} aria-hidden="true" /></ButtonLink>
        </div>
      </section>
    </>
  )
}
