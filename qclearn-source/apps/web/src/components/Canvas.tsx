import { useDraggable } from '@dnd-kit/core'
import { useEffect, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { Tex } from './Prose.tsx'
import { symbolLatex } from '../help.ts'
import { MAX_CLBITS, MAX_QUBITS, type Doc, type Placement } from '../document.ts'
import { gateInfo, tileLabel } from '../help.ts'

export const CELL = 56
/** Height of a classical wire's row, which is lower than a qubit's because nothing is placed on it. */
export const CCELL = 40
/** Links to different classical wires leave a measure at slightly different places, so two measures in one column stay apart. */
export const linkShift = (clbit: number) => [0, 6, -6, 12][clbit % 4]
/** The wires start short and grow: a few columns, or the last gate plus a couple of empty ones to drop the next gate in. */
export const MIN_COLUMNS = 4
export const SPARE_COLUMNS = 2
/** Height of the strip above the wires where the probe is placed. */
export const RULER = 20
// Columns drawn either side of the visible ones, and how many are assumed visible before measuring.
const MARGIN = 4
const ASSUMED_VISIBLE = 30

type Props = {
  doc: Doc
  selected: string | null
  dragged: string | null
  hover: { wire: number; column: number } | null
  gridRef: Ref<HTMLDivElement>
  onCell: (wire: number, column: number) => void
  onSelect: (id: string) => void
  onRemoveWire: (wire: number) => void
  onRemoveClbit?: (clbit: number) => void
  /** The [+] beside the last wire of each kind adds one more. */
  onAddWire?: () => void
  onAddClbit?: () => void
  /** Where the probe sits (a gap between columns, 0 is before the first), or null when there is none. */
  probe?: number | null
  onProbe?: (gap: number | null) => void
}

/** One end of a gate: its control dot or target tile on one wire. */
function Node({ item, index, selected, onSelect }: {
  item: Placement
  index: number
  selected: boolean
  onSelect: (id: string) => void
}) {
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: `node:${item.id}:${index}`,
    data: { kind: 'node', id: item.id, index, name: item.name },
  })
  const info = gateInfo(item.name)
  const wire = item.wires[index]
  const control = index < info.controls
  const flip = ['cx', 'ccx', 'rcccx'].includes(item.name)
  const shape = control || item.name === 'cz' ? 'dot' : flip ? 'plus' : item.name === 'swap' ? 'cross' : item.name === 'barrier' ? 'divider' : 'tile'
  const label = shape === 'divider' || shape === 'dot' ? '' : shape === 'plus' ? '+' : shape === 'cross' ? '×' : tileLabel(item.name, item.params)
  // Only the first end is announced, so each gate is one item for keyboards and screen readers.
  const lead = index === 0
  return (
    <button
      ref={setNodeRef}
      {...listeners}
      type="button"
      className={`node ${shape} family-${info.family}${selected ? ' selected' : ''}${isDragging ? ' dragging' : ''}`}
      style={{ left: item.column * CELL, top: wire * CELL }}
      tabIndex={lead ? 0 : -1}
      aria-hidden={lead ? undefined : true}
      aria-label={lead ? `${item.name.toUpperCase()} gate on ${item.wires.map(w => `q${w}`).join(', ')}` : undefined}
      onClick={() => onSelect(item.id)}
    >
      {shape !== 'divider' && <i className="port in" aria-hidden="true" />}
      <span className={label.length > 3 ? 'long' : undefined}>{item.name === 'measure' ? <Meter /> : symbolLatex(item.name) ? <Tex latex={symbolLatex(item.name)!} plain={label} /> : label}</span>
      {shape !== 'divider' && item.name !== 'measure' && <i className="port out" aria-hidden="true" />}
    </button>
  )
}

/** The standard measurement symbol: a dial with a needle. */
function Meter() {
  return (
    <svg className="meter" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <path d="M3 17 A9 9 0 0 1 21 17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <line x1="12" y1="17" x2="18" y2="7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function Canvas({ doc, selected, dragged, hover, gridRef, onCell, onSelect, onRemoveWire, onRemoveClbit = () => {}, onAddWire = () => {}, onAddClbit = () => {}, probe: rawProbe = null, onProbe = () => {} }: Props) {
  const columns = Math.max(MIN_COLUMNS, ...doc.items.map(i => i.column + 1 + SPARE_COLUMNS))
  // A probe past the end (gates were deleted) is drawn at the end.
  const probe = rawProbe === null ? null : Math.min(rawProbe, columns)
  const wires = Array.from({ length: doc.qubits }, (_, i) => i)
  const clbits = Array.from({ length: doc.clbits }, (_, i) => i)
  const quantumHeight = doc.qubits * CELL
  const clbitY = (c: number) => quantumHeight + c * CCELL + CCELL / 2
  // One cell is in the tab order; arrow keys move between cells.
  const [focus, setFocus] = useState({ wire: 0, column: 0 })

  // Only the columns near the view are in the page, so long circuits stay quick to edit.
  const scroller = useRef<HTMLDivElement>(null)
  // When the probe moves by keyboard, focus follows it so the next arrow press works.
  const ruler = useRef<HTMLDivElement>(null)
  // The stop function of a probe drag in progress, so leaving the page mid-drag leaves nothing behind.
  const drag = useRef<(() => void) | null>(null)
  useEffect(() => () => drag.current?.(), [])
  useEffect(() => {
    const bar = ruler.current
    if (bar?.contains(document.activeElement)) bar.querySelector<HTMLElement>('.gap.active')?.focus()
  }, [probe])
  const [view, setView] = useState({ start: 0, count: ASSUMED_VISIBLE })
  function measure() {
    const element = scroller.current
    if (!element) return
    const start = Math.floor(element.scrollLeft / CELL)
    const count = element.clientWidth ? Math.ceil(element.clientWidth / CELL) + 1 : ASSUMED_VISIBLE
    setView(v => (v.start === start && v.count === count ? v : { start, count }))
  }
  useEffect(() => {
    measure()
    window.addEventListener('resize', measure)
    // The panel can change width without the window changing (splitters, detaching a neighbour).
    const watch = typeof ResizeObserver === 'undefined' || !scroller.current ? null : new ResizeObserver(measure)
    if (watch && scroller.current) watch.observe(scroller.current)
    return () => {
      window.removeEventListener('resize', measure)
      watch?.disconnect()
    }
  }, [])
  const first = Math.max(0, Math.min(view.start, columns - 1) - MARGIN)
  const last = Math.min(columns - 1, view.start + view.count + MARGIN)
  const shown = Array.from({ length: last - first + 1 }, (_, i) => first + i)
  // The selected and dragged gates stay mounted even when scrolled away, so a drag is not lost.
  const items = doc.items.filter(i => (i.column >= first && i.column <= last) || i.id === selected || i.id === dragged)

  const current = { wire: Math.min(focus.wire, doc.qubits - 1), column: Math.max(first, Math.min(focus.column, last)) }

  function arrows(event: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, [number, number]> = {
      ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
    }
    const step = steps[event.key]
    const from = (event.target as HTMLElement).dataset
    if (!step || from.wire === undefined) return
    event.preventDefault()
    const wire = Math.max(0, Math.min(doc.qubits - 1, Number(from.wire) + step[0]))
    const column = Math.max(0, Math.min(columns - 1, Number(from.column) + step[1]))
    event.currentTarget.querySelector<HTMLElement>(`[data-wire="${wire}"][data-column="${column}"]`)?.focus()
  }

  return (
    <div className="sheet">
      <div className="wire-names">
        <div style={{ height: RULER }} />
        {wires.map(w => (
          <div key={w} className="wire-name" style={{ height: CELL }}>
            <button type="button" aria-label={`Remove wire q${w}`} title={w === 0 ? 'q0 cannot be removed' : 'Remove wire (every gate on it is removed too)'} disabled={w === 0} onClick={() => onRemoveWire(w)}>×</button>
            {w === doc.qubits - 1 ? (
              <button type="button" className="add" aria-label="Add wire" title={doc.qubits >= MAX_QUBITS ? `The limit is ${MAX_QUBITS} wires` : 'Add a wire'} disabled={doc.qubits >= MAX_QUBITS} onClick={onAddWire}>+</button>
            ) : (
              <span className="add-gap" aria-hidden="true" />
            )}
            <span><Tex latex={`q_{${w}}`} plain={`q${w}`} /></span>
            <span className="ket"><Tex latex={'\\lvert 0\\rangle'} plain="|0⟩" /></span>
          </div>
        ))}
        {/* c0 is always shown, so there is always a [+] for classical wires; until a measure or the [+] makes it real it is drawn faint. */}
        {(clbits.length ? clbits : [0]).map(c => (
          <div key={`c${c}`} className={`wire-name classical${c >= doc.clbits ? ' absent' : ''}`} style={{ height: CCELL }}>
            <button type="button" aria-label={`Remove classical wire c${c}`} title={c === 0 ? 'c0 cannot be removed' : 'Remove classical wire (measures that write to it are removed too)'} disabled={c === 0} onClick={() => onRemoveClbit(c)}>×</button>
            {c === Math.max(doc.clbits, 1) - 1 ? (
              <button type="button" className="add" aria-label="Add classical wire" title={doc.clbits >= MAX_CLBITS ? `The limit is ${MAX_CLBITS} classical wires` : 'Add a classical wire'} disabled={doc.clbits >= MAX_CLBITS} onClick={onAddClbit}>+</button>
            ) : (
              <span className="add-gap" aria-hidden="true" />
            )}
            <span><Tex latex={`c_{${c}}`} plain={`c${c}`} /></span>
          </div>
        ))}
      </div>
      <div ref={scroller} className="scroller" onScroll={measure}>
        <div ref={ruler} className="ruler" style={{ width: columns * CELL, height: RULER }}>
          {Array.from({ length: last - first + 2 }, (_, i) => first + i).map(gap => (
            <button
              key={gap}
              type="button"
              className={`gap${probe === gap ? ' active' : ''}`}
              style={{ left: gap * CELL - 9 }}
              aria-label={probe === gap ? `State probe before column ${gap}. Arrow keys move it, Escape removes it.` : `Show the state before column ${gap}`}
              title="Show the state here"
              tabIndex={probe === gap || (probe === null && gap === current.column) ? 0 : -1}
              onClick={() => onProbe(gap)}
              onKeyDown={e => {
                if (probe !== gap) return
                if (e.key === 'Escape') onProbe(null)
                else if (e.key === 'ArrowLeft') onProbe(Math.max(0, gap - 1))
                else if (e.key === 'ArrowRight') onProbe(Math.min(columns, gap + 1))
                else return
                e.preventDefault()
              }}
              onPointerDown={e => {
                if (probe !== gap) return
                const bar = e.currentTarget.parentElement!.getBoundingClientRect()
                const move = (m: PointerEvent) => onProbe(Math.max(0, Math.min(columns, Math.round((m.clientX - bar.left) / CELL))))
                const stop = () => {
                  window.removeEventListener('pointermove', move)
                  window.removeEventListener('pointerup', stop)
                  window.removeEventListener('pointercancel', stop)
                  drag.current = null
                }
                drag.current?.()
                drag.current = stop
                window.addEventListener('pointermove', move)
                window.addEventListener('pointerup', stop)
                window.addEventListener('pointercancel', stop)
              }}
            />
          ))}
        </div>
        <div ref={gridRef} className="grid" style={{ width: columns * CELL, height: quantumHeight + doc.clbits * CCELL }} onKeyDown={arrows}>
          {wires.map(w => <div key={w} className="line" style={{ top: w * CELL + CELL / 2 }} />)}
          {clbits.map(c => <div key={`c${c}`} className="line classical" style={{ top: clbitY(c) }} />)}
          {items.filter(i => i.name === 'measure' && i.clbit !== undefined && i.clbit < doc.clbits).map(item => (
            <div key={`m${item.id}`}>
              <div className="link-line classical" style={{ left: item.column * CELL + CELL / 2 - 2.5 + linkShift(item.clbit!), top: item.wires[0] * CELL + CELL / 2, height: clbitY(item.clbit!) - (item.wires[0] * CELL + CELL / 2) }} />
              <i className="arrow-head" style={{ left: item.column * CELL + CELL / 2 - 5 + linkShift(item.clbit!), top: clbitY(item.clbit!) - 10 }} aria-hidden="true" />
            </div>
          ))}
          {probe !== null && <div className="probe-line" style={{ left: probe * CELL - 1, height: quantumHeight }} />}
          {wires.map(w =>
            shown.map(c => (
              <button
                key={`${w}:${c}`}
                type="button"
                className={`cell${hover?.wire === w && hover.column === c ? ' hover' : ''}`}
                style={{ left: c * CELL, top: w * CELL }}
                data-wire={w}
                data-column={c}
                tabIndex={current.wire === w && current.column === c ? 0 : -1}
                aria-label={`wire q${w} column ${c}`}
                onFocus={() => setFocus({ wire: w, column: c })}
                onClick={() => onCell(w, c)}
              />
            )),
          )}
          {items.filter(i => i.wires.length > 1 && i.name !== 'barrier').map(item => (
            <div
              key={item.id}
              className={`link-line family-${gateInfo(item.name).family}`}
              style={{
                left: item.column * CELL + CELL / 2 - 1,
                top: Math.min(...item.wires) * CELL + CELL / 2,
                height: (Math.max(...item.wires) - Math.min(...item.wires)) * CELL,
              }}
            />
          ))}
          {items.map(item =>
            item.wires.map((_, index) => (
              <Node key={`${item.id}:${index}`} item={item} index={index} selected={selected === item.id} onSelect={onSelect} />
            )),
          )}
        </div>
      </div>
    </div>
  )
}
