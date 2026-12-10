import { Component } from 'react'
import { Link } from 'react-router-dom'

export class RouteErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <section className="shell availability">
        <div className="card availability__card">
          <h1>This page could not load</h1>
          <p>Reload the page to try again, or return to the ContextGuard homepage.</p>
          <div className="route-recovery">
            <button className="button button--primary" type="button" onClick={() => window.location.reload()}>Reload page</button>
            <Link to="/">Back to homepage</Link>
          </div>
        </div>
      </section>
    )
  }
}
