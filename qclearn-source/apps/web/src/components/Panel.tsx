import { useEffect, useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { keepVisible, type Rect } from '../layout.ts'

type Props = {
  title: string
  /** Controls that belong to this panel, shown in its title bar. */
  actions?: ReactNode
  /** A strip between the title bar and the body, such as tabs. */
  tabs?: ReactNode
  /** Where the panel floats, or undefined while it is docked. */
  floating?: Rect
  onFloat: (rect: Rect | null) => void
  className?: string
  style?: CSSProperties
  /** Let the body scroll (for lists that can be long); otherwise whatever does not fit is clipped. */
  scroll?: boolean
  children: ReactNode
}

/** A titled box that can be detached into a floating window and docked back. The children stay mounted either way. */
export function Panel({ title, actions, tabs, floating, onFloat, className = '', style, scroll = false, children }: Props) {
  const box = useRef<HTMLElement>(null)
  const drag = useRef<{ dx: number; dy: number } | null>(null)

  // A floating window can be resized from its corner; remember the size it was given.
  useEffect(() => {
    const el = box.current
    if (!floating || !el || typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(() => {
      const w = Math.round(el.offsetWidth)
      const h = Math.round(el.offsetHeight)
      if (w === 0 || h === 0) return // hidden (for example while Learn is open): keep the size it had
      if (Math.abs(w - floating.w) > 1 || Math.abs(h - floating.h) > 1) onFloat({ ...floating, w, h })
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [floating, onFloat])

  function detach() {
    const r = box.current!.getBoundingClientRect()
    onFloat(keepVisible({ x: r.left + 24, y: r.top + 24, w: Math.max(300, r.width), h: Math.max(200, r.height) }, innerWidth, innerHeight))
  }
  function down(e: PointerEvent<HTMLElement>) {
    if (!floating || (e.target as HTMLElement).closest('.panel-actions, button')) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    drag.current = { dx: e.clientX - floating.x, dy: e.clientY - floating.y }
  }
  function move(e: PointerEvent<HTMLElement>) {
    if (!drag.current || !floating) return
    onFloat(keepVisible({ ...floating, x: e.clientX - drag.current.dx, y: e.clientY - drag.current.dy }, innerWidth, innerHeight))
  }

  const place: CSSProperties | undefined = floating ? { left: floating.x, top: floating.y, width: floating.w, height: floating.h } : style
  return (
    <section role="group" ref={box} className={`panel ${floating ? 'float' : ''} ${className}`} style={place} aria-label={title}>
      <header onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
        <h2>{title}</h2>
        <div className="panel-actions">
          {actions}
          <button
            type="button"
            className="icon"
            aria-label={floating ? `Dock ${title}` : `Detach ${title}`}
            title={floating ? 'Put it back in the window' : 'Open it as a floating window'}
            onClick={() => (floating ? onFloat(null) : detach())}
          >
            {floating ? '⇲' : '⧉'}
          </button>
        </div>
      </header>
      {tabs}
      <div className={`panel-body${scroll ? ' scroll' : ''}`}>{children}</div>
    </section>
  )
}
