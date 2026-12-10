import { Link } from 'react-router-dom'

export function ButtonLink({ to, children, variant = 'primary', ...props }) {
  return <Link {...props} to={to} className={`button button--${variant}`}>{children}</Link>
}
