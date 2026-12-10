import { useEffect, useId, useRef, useState } from 'react'

export function AdminTableRegion({ label, children }) {
  const region = useRef(null)
  const hintId = useId()
  const [overflowing, setOverflowing] = useState(false)

  useEffect(() => {
    const container = region.current
    const measure = () => setOverflowing(container.scrollWidth > container.clientWidth + 1)
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    observer.observe(container.firstElementChild)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      {overflowing && <p id={hintId} className="admin-table-hint">Scroll sideways to view more columns.</p>}
      <div className="admin-table-scroll" ref={region} role="region" aria-label={label}
        aria-describedby={overflowing ? hintId : undefined} tabIndex={overflowing ? 0 : undefined}>
        {children}
      </div>
    </>
  )
}
