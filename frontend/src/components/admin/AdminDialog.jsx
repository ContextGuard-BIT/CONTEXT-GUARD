import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

export function AdminDialog({ title, onClose, children }) {
  const dialog = useRef(null)
  const heading = useRef(null)
  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
    heading.current.focus()
  }, [title])

  return (
    <dialog className="admin-dialog card" ref={dialog} aria-labelledby="admin-dialog-title" onClose={onClose}>
      <div className="admin-dialog-head">
        <h2 id="admin-dialog-title" ref={heading} tabIndex={-1}>{title}</h2>
        <button type="button" className="admin-button" aria-label="Close dialog" onClick={() => dialog.current.close()}><X size={20} aria-hidden="true" /></button>
      </div>
      {children}
    </dialog>
  )
}

export function ConfirmationDialog({ title, action, onClose, children }) {
  return (
    <AdminDialog title={title} onClose={onClose}>
      <p>{children}</p>
      <p className="admin-muted" id="admin-mutation-note">This action requires a confirmed, authorized backend API.</p>
      <div className="admin-actions">
        <button className="admin-button" type="button" disabled aria-describedby="admin-mutation-note">{action}</button>
        <form method="dialog"><button className="admin-button" type="submit">Cancel</button></form>
      </div>
    </AdminDialog>
  )
}
