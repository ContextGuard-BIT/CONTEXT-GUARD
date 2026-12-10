import { useRef, useState } from 'react'
import { Activity, ArrowLeft, ChevronRight, Database, Files, HardDrive, LayoutGrid, List, Menu, Settings, SquareStack } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { adminSections, adminSectionUrl } from '../../constants/admin.js'
import '../../styles/admin.css'

const icons = {
  overview: LayoutGrid, sources: Database, datasets: Files, models: SquareStack, evaluation: Activity,
  retrieval: HardDrive, logs: List, settings: Settings,
}

export function AdminLayout({ base, section, label, notice, children }) {
  const [open, setOpen] = useState(false)
  const menu = useRef(null)
  function handleEscape(event) {
    if (event.key !== 'Escape' || !open) return
    setOpen(false)
    menu.current?.focus()
  }
  return (
    <div className="admin-shell shell">
      <aside className="admin-sidebar card" onKeyDown={handleEscape}>
        <div className="admin-sidebar-head">
          <div><p className="eyebrow">ContextGuard</p><strong>Administration</strong></div>
          <button type="button" ref={menu} className="admin-button admin-menu-toggle" aria-expanded={open} aria-controls="admin-navigation" onClick={() => setOpen(!open)}><Menu size={17} aria-hidden="true" /> Sections</button>
        </div>
        <nav id="admin-navigation" className={`admin-navigation${open ? ' is-open' : ''}`} aria-label="Admin navigation">
          {adminSections.map((item) => {
            const Icon = icons[item.id]
            return <NavLink end key={item.id} to={adminSectionUrl(base, item.path)} onClick={() => setOpen(false)}><Icon size={17} aria-hidden="true" />{item.label}</NavLink>
          })}
        </nav>
        <Link className="admin-return" to="/"><ArrowLeft size={16} aria-hidden="true" /> Main website</Link>
      </aside>
      <div className="admin-content">
        <header className="admin-heading">
          <nav className="admin-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link><ChevronRight size={14} aria-hidden="true" />
            {section?.path && <><Link to={base}>Administration</Link><ChevronRight size={14} aria-hidden="true" /></>}
            <span aria-current="page">{section?.path ? section.label : 'Administration'}</span>
          </nav>
          {label && <p className="admin-preview-label">{label}</p>}
          <h1>{section?.title ?? 'Administration'}</h1>
          {section && <p>{section.description}</p>}
          {notice && <p className="admin-preview-note">{notice}</p>}
        </header>
        {children}
      </div>
    </div>
  )
}
