import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'

type Props = {
  label: string
  /** Which way the bar runs: a vertical bar changes widths, a horizontal bar changes heights. */
  orientation: 'vertical' | 'horizontal'
  /** The size being changed, in pixels. */
  value: number
  /** Called with the wanted size; the parent clamps it. */
  onChange: (next: number) => void
  /** True when dragging toward the start (left or up) makes the panel bigger. */
  reverse?: boolean
  /** Where the bar sits in the workspace grid. */
  style?: CSSProperties
}

const STEP = 16

/** A bar between two panels that resizes one of them by dragging or with the arrow keys. */
export function Splitter({ label, orientation, value, onChange, reverse = false, style }: Props) {
  const drag = useRef<{ from: number; start: number } | null>(null)
  const vertical = orientation === 'vertical'
  const sign = reverse ? -1 : 1

  function down(e: PointerEvent<HTMLDivElement>) {
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    drag.current = { from: vertical ? e.clientX : e.clientY, start: value }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return
    onChange(drag.current.start + sign * ((vertical ? e.clientX : e.clientY) - drag.current.from))
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    const more = vertical ? 'ArrowRight' : 'ArrowDown'
    const less = vertical ? 'ArrowLeft' : 'ArrowUp'
    if (e.key !== more && e.key !== less) return
    e.preventDefault()
    onChange(value + sign * (e.key === more ? STEP : -STEP))
  }
  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      aria-valuenow={Math.round(value)}
      tabIndex={0}
      className={`split ${vertical ? 'v' : 'h'}`}
      style={style}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={key}
    />
  )
}
