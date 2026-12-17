/** Sizes of the panels, and the rules that keep them from overlapping. Pure, so the rules are easy to test. */
export type PanelId = 'gates' | 'circuit' | 'state' | 'results' | 'tools' | 'python'
export type Rect = { x: number; y: number; w: number; h: number }
export type Layout = {
  /** Widths, in pixels, of the left and right panels and of State; height of the State/Results row. */
  gates: number
  tools: number
  /** null means State and Results share the row equally (the default); a number is the width the user dragged State to. */
  state: number | null
  lower: number
  /** True when Gates stops above the State/Results row, so that row runs from the window's left edge; false when Gates is as tall as the window. */
  wide: boolean
  /** Panels that are detached, with where they float. */
  floating: Partial<Record<PanelId, Rect>>
}

/** The least width that holds one item comfortably. */
export const MIN: Record<PanelId, number> = { gates: 84, circuit: 300, state: 250, results: 200, tools: 250, python: 250 }
export const MIN_LOWER = 110
export const MIN_CIRCUIT_HEIGHT = 120
export const SPLIT = 6
export const PAD = 6
export const STORE = 'qclearn-layout'

export const defaultLayout = (): Layout => ({ gates: 128, tools: 290, state: null, lower: 270, wide: true, floating: {} })

export const IDS: PanelId[] = ['gates', 'circuit', 'state', 'results', 'tools', 'python']

/** The panels that sit in the window (are not floating). The right-hand column, whose width is `tools`, counts as there while either Gate or Python is in it. */
export function dockedPanels(floating: Layout['floating']): Set<PanelId> {
  const docked = new Set(IDS.filter(id => !floating[id]))
  if (docked.has('python')) docked.add('tools')
  return docked
}
const finite = (v: unknown, low: number, high: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= low && v <= high

/** The widest a side panel may be: the centre keeps room for State and Results (or the circuit alone when one floats). */
export function clampSide(layout: Layout, which: 'gates' | 'tools', want: number, windowWidth: number, docked: ReadonlySet<PanelId>): number {
  const otherId = which === 'gates' ? 'tools' : 'gates'
  const other = docked.has(otherId) ? layout[otherId] + SPLIT : 0
  const centre = docked.has('state') && docked.has('results') ? MIN.state + MIN.results + SPLIT : MIN.circuit
  const max = windowWidth - 2 * PAD - SPLIT - other - centre
  return Math.max(MIN[which], Math.min(want, max))
}

/** State's width, leaving Results its minimum. */
export const clampState = (want: number, rowWidth: number): number => Math.max(MIN.state, Math.min(want, rowWidth - MIN.results - SPLIT))
/** The height of the State/Results row, leaving the circuit its minimum. */
export const clampLower = (want: number, centreHeight: number): number => Math.max(MIN_LOWER, Math.min(want, centreHeight - MIN_CIRCUIT_HEIGHT - SPLIT))

/** Reads saved sizes. Anything that is not a complete, sensible layout is ignored in favour of the defaults. */
export function parseLayout(text: string | null): Layout {
  try {
    const data = JSON.parse(text ?? '')
    if (typeof data !== 'object' || data === null) return defaultLayout()
    const { gates, tools, state, lower, floating, wide = true } = data
    if (!finite(gates, MIN.gates, 1200) || !finite(tools, MIN.tools, 1200) || !(state === null || finite(state, MIN.state, 4000)) || !finite(lower, MIN_LOWER, 2000)) return defaultLayout()
    if (typeof wide !== 'boolean' || typeof floating !== 'object' || floating === null || Array.isArray(floating)) return defaultLayout()
    const kept: Layout['floating'] = {}
    for (const [id, r] of Object.entries(floating) as [string, Rect][]) {
      if (!IDS.includes(id as PanelId) || !r || !finite(r.x, -5000, 10000) || !finite(r.y, -5000, 10000) || !finite(r.w, 100, 5000) || !finite(r.h, 80, 5000)) return defaultLayout()
      kept[id as PanelId] = { x: r.x, y: r.y, w: r.w, h: r.h }
    }
    return { gates, tools, state, lower, wide, floating: kept }
  } catch {
    return defaultLayout()
  }
}

/** Keeps a floating window's title bar reachable inside the window. */
export const keepVisible = (r: Rect, windowWidth: number, windowHeight: number): Rect => ({
  ...r,
  x: Math.max(0, Math.min(r.x, windowWidth - 80)),
  y: Math.max(0, Math.min(r.y, windowHeight - 40)),
})

/** Chrome around the workspace: the top bar, the footer and the padding. */
const CHROME = 38 + 22 + 2 * PAD

/** Fits saved sizes to the window as it is now, so a layout made on a big screen cannot hide panels on a small one. */
export function fitLayout(layout: Layout, windowWidth: number, windowHeight: number): Layout {
  const docked = dockedPanels(layout.floating)
  let next = { ...layout }
  next.gates = clampSide(next, 'gates', next.gates, windowWidth, docked)
  next.tools = clampSide(next, 'tools', next.tools, windowWidth, docked)
  next.gates = clampSide(next, 'gates', next.gates, windowWidth, docked)
  const rowWidth = windowWidth - 2 * PAD - (docked.has('gates') ? next.gates + SPLIT : 0) - (docked.has('tools') ? next.tools + SPLIT : 0) - SPLIT
  if (next.state !== null) next.state = clampState(next.state, rowWidth)
  next.lower = clampLower(next.lower, windowHeight - CHROME)
  const floating: Layout['floating'] = {}
  for (const id of IDS) if (layout.floating[id]) floating[id] = keepVisible(layout.floating[id]!, windowWidth, windowHeight)
  next = { ...next, floating }
  const same = (a: Rect, b: Rect) => a.x === b.x && a.y === b.y
  const unchanged = next.gates === layout.gates && next.tools === layout.tools && next.state === layout.state && next.lower === layout.lower && IDS.every(id => !layout.floating[id] || same(layout.floating[id]!, floating[id]!))
  return unchanged ? layout : next
}
