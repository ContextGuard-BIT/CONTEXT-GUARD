import { CircleAlert, KeyRound, LoaderCircle } from 'lucide-react'

export function AdminEmptyState({ title, children }) {
  return <section className="card admin-panel admin-state"><h2>{title}</h2><p>{children}</p></section>
}

export function AdminErrorState({ title = 'This view could not be loaded', children }) {
  return <section className="card admin-panel admin-state" role="alert"><span className="icon-tile"><CircleAlert size={21} aria-hidden="true" /></span><h2>{title}</h2><p>{children}</p></section>
}

const access = {
  not_configured: ['Administration access unavailable', 'Administrator authentication requires a confirmed backend session. Management data and operations are unavailable.'],
  checking: ['Checking authorization', 'Waiting for the administrator session check.'],
  authorized: ['Administrator session confirmed', 'The backend controls access to each operation.'],
  unauthorized: ['Administrator access required', 'The current session does not have administrative permission.'],
  expired: ['Administrator session expired', 'Sign in through the configured authentication service to continue.'],
  unavailable: ['Administration service unavailable', 'The server could not verify the administrator session.'],
}

export function AdminAccessState({ state }) {
  const [title, detail] = access[state] ?? access.unavailable
  return (
    <section className="card admin-panel admin-state" aria-labelledby="admin-access-title" role="status">
      <span className="icon-tile">{state === 'checking' ? <LoaderCircle size={22} aria-hidden="true" /> : <KeyRound size={22} aria-hidden="true" />}</span>
      <h2 id="admin-access-title">{title}</h2>
      <p>{detail}</p>
    </section>
  )
}
