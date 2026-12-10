import { FileText, Image, Link2, Newspaper } from 'lucide-react'

const formats = [
  { id: 'text', label: 'Plain text', Icon: FileText },
  { id: 'headline', label: 'News headline', Icon: Newspaper },
  { id: 'url', label: 'URL', Icon: Link2 },
  { id: 'image', label: 'Screenshot or image', Icon: Image },
]

export function InputTabs({ mode, onChange, children }) {
  function handleNavigation(event, index) {
    const offsets = { ArrowLeft: -1, ArrowRight: 1 }
    if (matchMedia('(max-width: 38rem)').matches) {
      offsets.ArrowUp = -2
      offsets.ArrowDown = 2
    }
    let target
    if (event.key === 'Home') target = 0
    else if (event.key === 'End') target = formats.length - 1
    else if (Object.hasOwn(offsets, event.key)) target = (index + offsets[event.key] + formats.length) % formats.length
    else return

    event.preventDefault()
    event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[target].focus()
    onChange(formats[target].id)
  }

  return (
    <>
      <div className="analyzer-tabs" role="tablist" aria-label="Input format">
        {formats.map(({ id, label, Icon }, index) => (
          <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={id === mode} aria-controls={`panel-${id}`} tabIndex={id === mode ? 0 : -1} onClick={() => onChange(id)} onKeyDown={(event) => handleNavigation(event, index)}>
            <Icon size={18} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>
      {formats.map(({ id }) => (
        <div key={id} id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} className="analyzer-panel" hidden={id !== mode}>
          {id === mode && children}
        </div>
      ))}
    </>
  )
}
