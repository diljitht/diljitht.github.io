import {
  DndContext, DragOverlay, PointerSensor, useSensor, useSensors, type DragEndEvent, type DragMoveEvent,
} from '@dnd-kit/core'
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { CELL, Canvas } from './components/Canvas.tsx'
import { StatePanel } from './components/StatePanel.tsx'
import { stopColumn } from './state.ts'
import { Results } from './components/Results.tsx'
import { Inspector } from './components/Inspector.tsx'
import { PythonPanel } from './components/PythonPanel.tsx'
import { Palette } from './components/Palette.tsx'
import {
  MAX_CLBITS, MAX_ITEMS, MAX_QUBITS, addClbit, addWire, arity, emptyDoc, move, moveWire, place, remove, removeClbit, removeWire, setClbit, setParam,
  type Doc,
} from './document.ts'
import { TabStrip } from './components/TabStrip.tsx'
import { MAX_TABS, TABS_STORE, cleanName, restoreTabs, saveTabs, useTabs } from './tabs.ts'
import { EXAMPLES } from './examples.ts'
import type { RunResult } from './execute.ts'
import { MAX_FILE_BYTES, parse, serialize } from './files.ts'
import { chipSymbol, gateInfo } from './help.ts'
import { createRunner, type Runner } from './runner.ts'
import { Learn } from './components/Learn.tsx'
import { LESSONS } from './lessons/index.ts'
import { useView } from './learn.ts'
import { Panel } from './components/Panel.tsx'
import { Splitter } from './components/Splitter.tsx'
import { STORE as LAYOUT_STORE, IDS, MIN_LOWER, SPLIT, clampLower, dockedPanels, clampSide, fitLayout, clampState, defaultLayout, parseLayout, type PanelId, type Rect } from './layout.ts'

const STORE = 'qclearn'
/** How far up the grip at the bottom of Gates must be dragged to shorten it, and how far below the smallest State row the bar above it must be dragged to make Gates full height again. */
const GRIP = 12
const UNGRIP = 8
const BAD_FILE = "That file isn't a valid QCLearn circuit."

/** The circuit from last time, or an empty one. */
function restoreOne(): { doc: Doc; lost: boolean } {
  // A circuit saved under the site's earlier name (qweave) is still found.
  const saved = localStorage.getItem(STORE) ?? localStorage.getItem('qweave')
  try {
    return { doc: parse(saved ?? ''), lost: false }
  } catch {
    // Nothing saved yet is normal; anything else is kept under another name before it can be overwritten.
    if (saved) {
      try {
        localStorage.setItem(`${STORE}-backup`, saved)
      } catch {
        // Storage can be blocked or full.
      }
    }
    return { doc: emptyDoc(), lost: Boolean(saved) }
  }
}

/** The open circuits from last time (or the one saved by earlier versions, or an empty one). */
function restore() {
  const saved = restoreTabs(localStorage.getItem(TABS_STORE))
  if (saved) return { tabs: saved.tabs, active: saved.active, lost: false }
  const one = restoreOne()
  return { tabs: [{ name: 'Circuit 1', doc: one.doc }], active: 0, lost: one.lost }
}

function download(name: string, text: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: name.endsWith('.py') ? 'text/x-python' : 'text/plain' }))
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
}

type Drag = { kind: 'palette'; name: string } | { kind: 'node'; id: string; index: number; name: string }

const THEME = 'qclearn-theme'

export function App({ runner: given }: { runner?: Runner }) {
  const [initial] = useState(restore)
  const { view, lessonId, go } = useView()
  const [probe, setProbe] = useState<number | null>(null)
  const { doc, set, undo, redo, canUndo, canRedo, tabs, active, name: circuitName, all, activeIndex, open: openTab, select, close, rename } = useTabs(initial.tabs, initial.active)
  const [runner] = useState(() => given ?? createRunner())
  const [shotsText, setShotsText] = useState('1024')
  const [running, setRunning] = useState(false)
  // Results remember which circuit they came from, so they can never pass for another's.
  const [run, setRun] = useState<{ doc: Doc; result: RunResult | null; error: string | null } | null>(null)
  const [layout, setLayout] = useState(() => fitLayout(parseLayout(localStorage.getItem(LAYOUT_STORE)), innerWidth, innerHeight))
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem(THEME) === 'light' ? 'light' : 'dark'))
  const workspace = useRef<HTMLDivElement>(null)
  const lower = useRef<HTMLDivElement>(null)
  const docked = useMemo(() => dockedPanels(layout.floating), [layout.floating])
  // Each panel gets one stable function to float or dock it, so a floating window does not restart its size watcher on every render.
  const floaters = useMemo(() => {
    const make = (id: PanelId) => (rect: Rect | null) =>
      setLayout(l => {
        const { [id]: _gone, ...rest } = l.floating
        void _gone
        return { ...l, floating: rect ? { ...rest, [id]: rect } : rest }
      })
    return Object.fromEntries(IDS.map(id => [id, make(id)])) as Record<PanelId, (r: Rect | null) => void>
  }, [])
  const floatProps = (id: PanelId) => ({ floating: layout.floating[id], onFloat: floaters[id] })
  // When the window changes size, bring the panels back inside it.
  useEffect(() => {
    const refit = () => setLayout(l => fitLayout(l, innerWidth, innerHeight))
    addEventListener('resize', refit)
    return () => removeEventListener('resize', refit)
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(LAYOUT_STORE, JSON.stringify(layout))
    } catch {
      // Storage can be blocked or full; the layout simply is not remembered.
    }
  }, [layout])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(THEME, theme)
    } catch {
      // Not remembered.
    }
  }, [theme])
  const fileInput = useRef<HTMLInputElement>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [armed, setArmed] = useState<string | null>(null)
  const [message, setMessage] = useState(() =>
    initial.lost ? "Your last circuit uses features this site no longer has (or is bigger than 8 wires), so it couldn't be opened here. It was kept under the name qclearn-backup in this browser's storage." : '',
  )
  const [watch, setWatch] = useState<string | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [hover, setHover] = useState<{ wire: number; column: number } | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))
  const item = doc.items.find(i => i.id === selected)
  // The probe stops at the first measurement, because the state after it depends on the result.
  const probeAt = probe === null ? null : Math.min(probe, stopColumn(doc) ?? probe)

  // The workspace is a grid: Gates | bar | Circuit | bar | Gate and Python, over three rows (circuit, bar, State and Results).
  const sideDocked = !layout.floating.tools || !layout.floating.python
  const lowerFloating = layout.floating.state && layout.floating.results
  const showRowSplit = !layout.floating.state && !layout.floating.results && !layout.floating.circuit
  const workspaceGrid = {
    gridTemplateColumns: `${layout.floating.gates ? 0 : layout.gates}px ${layout.floating.gates ? 0 : SPLIT}px minmax(0, 1fr) ${sideDocked ? SPLIT : 0}px ${sideDocked ? layout.tools : 0}px`,
    gridTemplateRows: `minmax(0, 1fr) ${showRowSplit ? SPLIT : 0}px ${lowerFloating ? 0 : layout.lower}px`,
  }

  const shots = Number(shotsText)
  const shotsOk = Number.isInteger(shots) && shots >= 1 && shots <= 100000

  useEffect(() => {
    try {
      localStorage.setItem(STORE, serialize(doc))
      localStorage.setItem(TABS_STORE, saveTabs(all, activeIndex))
    } catch {
      // Storage can be blocked or full; the editor works without it.
    }
  }, [doc, all, activeIndex])

  useEffect(() => () => runner.cancel(), [runner])

  async function start(target: Doc = doc) {
    setRunning(true)
    setRun(null)
    try {
      setRun({ doc: target, result: await runner.run(target, shots), error: null })
    } catch (error) {
      const text = (error as Error).message
      if (text !== 'cancelled') setRun({ doc: target, result: null, error: text })
    }
    setRunning(false)
  }

  async function open(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error(BAD_FILE)
      const opened = parse(await file.text())
      if (openTab(opened, file.name.replace(/(\.qclearn)?\.json$/i, ''))) {
        reset()
        setMessage(`Opened ${file.name}.`)
      } else setMessage(`At most ${MAX_TABS} circuits can be open. Close one first.`)
    } catch {
      setMessage(BAD_FILE)
    }
  }

  /** Nothing is selected, armed or probed in a circuit that has just been switched to. */
  function reset() {
    setSelected(null)
    setArmed(null)
    setProbe(null)
  }

  function newCircuit() {
    if (openTab()) {
      reset()
      setMessage('')
    } else setMessage(`At most ${MAX_TABS} circuits can be open. Close one first.`)
  }

  function closeTab(id: string) {
    const doomed = all[tabs.findIndex(t => t.id === id)]
    if (doomed?.doc.items.length && !window.confirm(`Close ${doomed.name}? Its gates are not saved unless you used Save.`)) return
    close(id)
    reset()
  }

  /** Opens a circuit from a lesson figure in the editor. */
  function openFromLearn(next: Doc) {
    set(next)
    setSelected(null)
    setArmed(null)
    setMessage('')
    go('editor')
  }

  function example(name: string) {
    const chosen = EXAMPLES.find(e => e.name === name)
    if (!chosen) return
    set(chosen.doc)
    setSelected(null)
    setArmed(null)
    setMessage(chosen.about)
    setWatch(chosen.id)
  }

  useEffect(() => {
    function keys(event: globalThis.KeyboardEvent) {
      if (view === 'learn') return // the editor is hidden: its shortcuts must not touch it
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
      const command = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()
      if (command && key === 'z') event.shiftKey ? redo() : undo()
      else if (command && key === 'y') redo()
      else if ((event.key === 'Delete' || event.key === 'Backspace') && selected) set(remove(doc, selected))
      else if (event.key === 'Escape') {
        setArmed(null)
        setSelected(null)
      } else return
      event.preventDefault()
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [view, doc, selected, set, undo, redo])

  function add(name: string, wire: number, column: number) {
    const next = place(doc, name, wire, column)
    if (next === doc) {
      const need = arity(name, doc.qubits)
      setMessage(
        doc.items.length >= MAX_ITEMS
          ? `A circuit holds at most ${MAX_ITEMS} gates.`
          : need > doc.qubits
            ? `${gateInfo(name).title} needs ${need} wires. Add a wire first.`
            : 'There is no room for that gate.',
      )
      return
    }
    setMessage('')
    set(next)
    setSelected(next.items.at(-1)!.id)
  }

  /** The cell under the pointer, or null when it is off the grid. */
  function cellAt(event: DragEndEvent | DragMoveEvent) {
    const start = event.activatorEvent as PointerEvent
    const box = grid.current?.getBoundingClientRect()
    if (!box) return null
    const x = start.clientX + event.delta.x - box.left
    const y = start.clientY + event.delta.y - box.top
    // Only the qubit wires take gates: the classical wires below them are not drop targets.
    if (x < 0 || y < 0 || x >= box.width || y >= doc.qubits * CELL) return null
    return { wire: Math.floor(y / CELL), column: Math.floor(x / CELL) }
  }

  function drop(event: DragEndEvent) {
    const cell = cellAt(event)
    const data = event.active.data.current as Drag
    setDrag(null)
    setHover(null)
    if (!cell) return
    if (data.kind === 'palette') return add(data.name, cell.wire, cell.column)
    const moved = doc.items.find(i => i.id === data.id)
    if (!moved) return
    // Sideways moves the whole gate; straight up or down reconnects just that end.
    const reconnect = moved.wires.length > 1 && moved.name !== 'barrier' && cell.column === moved.column
    const wire = cell.wire - (moved.wires[data.index] - moved.wires[0])
    set(reconnect ? moveWire(doc, moved.id, data.index, cell.wire) : move(doc, moved.id, wire, cell.column))
    setSelected(moved.id)
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={e => setDrag(e.active.data.current as Drag)}
      onDragMove={e => setHover(cellAt(e))}
      onDragEnd={drop}
      onDragCancel={() => {
        setDrag(null)
        setHover(null)
      }}
    >
      <div className="app">
        <header className="topbar">
          <h1><i aria-hidden="true" />QCLearn</h1>
          <div className="group views">
            <button type="button" aria-pressed={view === 'editor'} onClick={() => go('editor')}>Editor</button>
            <button type="button" aria-pressed={view === 'learn'} onClick={() => go('learn', lessonId)}>Learn</button>
          </div>
          <div className="group">
            <select aria-label="Examples" value="" onChange={e => example(e.target.value)}>
              <option value="" disabled>Examples</option>
              {EXAMPLES.map(e => <option key={e.name}>{e.name}</option>)}
            </select>
            <button type="button" onClick={newCircuit}>New</button>
            <button type="button" onClick={() => fileInput.current?.click()}>Open</button>
            <input ref={fileInput} type="file" accept=".json" hidden aria-label="Open a saved circuit" onChange={open} />
            <button type="button" onClick={() => download(`${cleanName(circuitName, 'circuit')}.qclearn.json`, serialize(doc))}>Save</button>
          </div>
          <p role="status" aria-label="Message">{message}</p>
          {watch && message === EXAMPLES.find(e => e.id === watch)?.about && <button type="button" onClick={() => go('learn', `ex-${watch}`)}>Watch how it works</button>}
          <span className="grow" />
          <button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? 'Light' : 'Dark'}</button>
          <button type="button" title="Put every panel back where it started" onClick={() => setLayout(defaultLayout())}>Reset layout</button>
        </header>
        <div className="workspace" ref={workspace} hidden={view === 'learn'} style={workspaceGrid}>
          <Panel title="Gates" className="gates-panel" scroll style={{ gridColumn: 1, gridRow: layout.wide ? '1' : '1 / span 3' }} {...floatProps('gates')}>
            <Palette
              armed={armed}
              onArm={name => {
                setArmed(name)
                setSelected(null)
              }}
            />
          </Panel>
          {!layout.floating.gates && (
            <Splitter label="Resize Gates" orientation="vertical" style={{ gridColumn: 2, gridRow: layout.wide ? '1' : '1 / span 3' }} value={layout.gates} onChange={w => setLayout({ ...layout, gates: clampSide(layout, 'gates', w, innerWidth, docked) })} />
          )}
          {!layout.floating.gates && !layout.wide && (
            // Dragging this bar at the bottom of Gates upward shortens Gates, so the State and Results row runs from the left edge.
            <Splitter label="Shorten the Gates panel" orientation="horizontal" reverse style={{ gridColumn: 1, gridRow: '1 / span 3', alignSelf: 'end', marginBottom: -6 }} value={0} onChange={h => h >= GRIP && setLayout({ ...layout, wide: true })} />
          )}
          <Panel
            title="Circuit"
            className="circuit-panel"
            scroll
            style={{ gridColumn: 3, gridRow: 1 }}
            {...floatProps('circuit')}
              tabs={<TabStrip tabs={tabs} active={active} onSelect={id => { select(id); reset() }} onClose={closeTab} onRename={rename} onNew={newCircuit} />}
              actions={
                <>
                  <button type="button" onClick={undo} disabled={!canUndo}>Undo</button>
                  <button type="button" onClick={redo} disabled={!canRedo}>Redo</button>
                  <label className="shots">
                    Shots
                    <input type="number" min={1} max={100000} value={shotsText} onChange={e => setShotsText(e.target.value)} />
                  </label>
                  {running ? (
                    <button type="button" className="primary" onClick={() => runner.cancel()}>Cancel</button>
                  ) : (
                    <button type="button" className="primary" disabled={!shotsOk} onClick={() => start()}>Run</button>
                  )}
                </>
              }
          >
        <Canvas
          doc={doc}
          selected={selected}
          dragged={drag?.kind === 'node' ? drag.id : null}
          hover={hover}
          gridRef={grid}
          onCell={(wire, column) => (armed ? add(armed, wire, column) : setSelected(null))}
          onSelect={id => {
            setArmed(null)
            setSelected(id)
          }}
          onRemoveWire={wire => set(removeWire(doc, wire))}
          onRemoveClbit={clbit => set(removeClbit(doc, clbit))}
          onAddWire={() => set(addWire(doc))}
          onAddClbit={() => set(addClbit(doc))}
          probe={probeAt}
          onProbe={setProbe}
        />
          </Panel>
          {showRowSplit && (
            <Splitter
              label="Resize the state and results row"
              orientation="horizontal"
              reverse
              style={{ gridColumn: layout.wide ? '1 / span 3' : 3, gridRow: 2 }}
              value={layout.lower}
              onChange={h => {
                const room = workspace.current?.clientHeight ?? 600
                // Dragging a long way down in the wide layout puts Gates back to full height.
                setLayout({ ...layout, wide: layout.wide && h > MIN_LOWER - UNGRIP, lower: clampLower(h, room) })
              }}
            />
          )}
          <div className="lower" style={{ gridColumn: layout.wide ? '1 / span 3' : 3, gridRow: 3 }} ref={lower}>
            <Panel title="State" className="state-panel-box" scroll style={{ flex: layout.floating.results ? '1 1 0' : layout.state === null ? '1 1 0' : `0 1 ${layout.state}px` }} {...floatProps('state')}>
                {probe === null && (
                  <p className="probe-hint">
                    <button type="button" onClick={() => setProbe(Math.max(0, ...doc.items.map(i => i.column + 1)))}>Show state</button>
                    See the state, with its phases on a Q-sphere, at any point on the wires. Click a mark above the wires to move it.
                  </p>
                )}
                {probeAt !== null && <StatePanel doc={doc} column={probe!} onClose={() => setProbe(null)} />}
            </Panel>
            {!layout.floating.state && !layout.floating.results && (
              <Splitter label="Resize State" orientation="vertical" value={layout.state ?? Math.round(((lower.current?.clientWidth ?? 800) - SPLIT) / 2)} onChange={w => setLayout({ ...layout, state: clampState(w, lower.current?.clientWidth ?? 800) })} />
            )}
            <Panel title="Results" className="results-panel" scroll style={{ flex: '1 1 0' }} {...floatProps('results')}>
                <Results
                  result={run?.doc === doc ? run.result : null}
                  error={run?.doc === doc ? run.error : null}
                  stale={run !== null && run.doc !== doc}
                  running={running}
                />
            </Panel>
          </div>
          {sideDocked && (
            <Splitter label="Resize Tools" orientation="vertical" reverse style={{ gridColumn: 4, gridRow: '1 / span 3' }} value={layout.tools} onChange={w => setLayout({ ...layout, tools: clampSide(layout, 'tools', w, innerWidth, docked) })} />
          )}
          <div className="side" style={{ gridColumn: 5, gridRow: '1 / span 3' }}>
            <Panel title="Gate" className="tools-panel" style={{ flex: '1 1 0' }} {...floatProps('tools')}>
              <div className="tool-pane">
              <Inspector
                item={item}
                armed={armed}
                qubits={doc.qubits}
                clbits={doc.clbits}
                onClbit={clbit => item && set(setClbit(doc, item.id, clbit))}
                onWire={(index, wire) => item && set(moveWire(doc, item.id, index, wire))}
                onParam={(index, value) => item && set(setParam(doc, item.id, index, value))}
                onRemove={() => item && set(remove(doc, item.id))}
              />
              </div>
            </Panel>
            <Panel title="Python" className="python-panel" style={{ flex: '1.5 1 0' }} {...floatProps('python')}>
              <PythonPanel doc={doc} shots={shotsOk ? shots : 1024} onExport={code => download('circuit.py', code)} />
            </Panel>
          </div>
        </div>
        {view === 'learn' && <Learn lessons={LESSONS} examples={EXAMPLES} lessonId={lessonId} onSelect={id => go('learn', id)} onOpen={openFromLearn} />}
        <footer><span>Compatible with Qiskit. Not affiliated with or endorsed by IBM.</span><span className="grow" />{doc.qubits} wires · {doc.items.length} gates · limit {MAX_QUBITS} wires</footer>
      </div>
      <DragOverlay dropAnimation={null}>
        {drag && <div className={`chip family-${gateInfo(drag.name).family}${drag.name === 'barrier' ? ' chip-barrier' : ''}`}>{chipSymbol(drag.name)}</div>}
      </DragOverlay>
    </DndContext>
  )
}
