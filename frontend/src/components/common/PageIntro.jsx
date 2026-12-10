import '../../styles/education.css'

export function PageIntro({ label, title, children }) {
  return (
    <header className="edu-intro">
      <p className="eyebrow">{label}</p>
      <h1>{title}</h1>
      <p>{children}</p>
    </header>
  )
}
