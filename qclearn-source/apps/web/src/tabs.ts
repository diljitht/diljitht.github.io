/** Several circuits open at once, like browser tabs. Each tab keeps its own name and its own undo history. */
import { useCallback, useMemo, useState } from 'react'
import { emptyDoc, type Doc } from './document.ts'
import { parse, serialize } from './files.ts'

export const TABS_STORE = 'qclearn-tabs'
export const MAX_TABS = 12
export const MAX_NAME = 40

type Tab = { id: string; name: string; past: Doc[]; doc: Doc; future: Doc[] }
type State = { tabs: Tab[]; active: string }
export type TabInfo = { id: string; name: string }

let counter = 0
const newId = () => `t${Date.now().toString(36)}${(counter++).toString(36)}`

/** "Circuit 1", "Circuit 2", ...: the first number not already used by an open tab. */
export function defaultName(names: string[]): string {
  let n = 1
  while (names.includes(`Circuit ${n}`)) n++
  return `Circuit ${n}`
}

/** A name for a tab or a file: trimmed, no path characters, never empty. */
export function cleanName(raw: string, fallback: string): string {
  const name = raw.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME)
  return name || fallback
}

const fresh = (name: string, doc: Doc): Tab => ({ id: newId(), name, past: [], doc, future: [] })

/** The tabs saved last time, or null when there are none. Anything in them that is not a valid circuit is dropped. */
export function restoreTabs(saved: string | null): { tabs: { name: string; doc: Doc }[]; active: number } | null {
  if (!saved) return null
  try {
    const data = JSON.parse(saved)
    if (!Array.isArray(data?.tabs)) return null
    const tabs: { name: string; doc: Doc }[] = []
    let active = 0
    data.tabs.slice(0, MAX_TABS).forEach((t: any, i: number) => {
      try {
        if (typeof t?.name !== 'string' || typeof t.doc !== 'string') return
        if (i === data.active) active = tabs.length
        tabs.push({ name: cleanName(t.name, `Circuit ${i + 1}`), doc: parse(t.doc) })
      } catch {
        // A damaged tab is left out; the others still open.
      }
    })
    return tabs.length ? { tabs, active } : null
  } catch {
    return null
  }
}

export function saveTabs(tabs: { name: string; doc: Doc }[], active: number): string {
  return JSON.stringify({ active, tabs: tabs.map(t => ({ name: t.name, doc: serialize(t.doc) })) })
}

export function useTabs(initial: { name: string; doc: Doc }[], initialActive = 0) {
  const [state, setState] = useState<State>(() => {
    const tabs = (initial.length ? initial : [{ name: 'Circuit 1', doc: emptyDoc() }]).map(t => fresh(t.name, t.doc))
    return { tabs, active: tabs[Math.min(initialActive, tabs.length - 1)].id }
  })
  const current = state.tabs.find(t => t.id === state.active)!

  const edit = useCallback((change: (t: Tab) => Tab) => {
    setState(s => ({ ...s, tabs: s.tabs.map(t => (t.id === s.active ? change(t) : t)) }))
  }, [])
  const set = useCallback((next: Doc) => {
    edit(t => (next === t.doc ? t : { ...t, past: [...t.past.slice(-199), t.doc], doc: next, future: [] }))
  }, [edit])
  const undo = useCallback(() => {
    edit(t => (t.past.length ? { ...t, past: t.past.slice(0, -1), doc: t.past.at(-1)!, future: [t.doc, ...t.future] } : t))
  }, [edit])
  const redo = useCallback(() => {
    edit(t => (t.future.length ? { ...t, past: [...t.past, t.doc], doc: t.future[0], future: t.future.slice(1) } : t))
  }, [edit])

  /** Opens a tab and switches to it. Returns false when there are already too many. */
  const open = useCallback((doc: Doc = emptyDoc(), name?: string) => {
    let ok = true
    setState(s => {
      if (s.tabs.length >= MAX_TABS) {
        ok = false
        return s
      }
      const tab = fresh(name ? cleanName(name, defaultName(s.tabs.map(t => t.name))) : defaultName(s.tabs.map(t => t.name)), doc)
      return { tabs: [...s.tabs, tab], active: tab.id }
    })
    return ok
  }, [])
  const select = useCallback((id: string) => setState(s => (s.tabs.some(t => t.id === id) ? { ...s, active: id } : s)), [])
  const close = useCallback((id: string) => {
    setState(s => {
      if (s.tabs.length <= 1) return s
      const at = s.tabs.findIndex(t => t.id === id)
      const tabs = s.tabs.filter(t => t.id !== id)
      return { tabs, active: s.active === id ? tabs[Math.min(at, tabs.length - 1)].id : s.active }
    })
  }, [])
  const rename = useCallback((id: string, name: string) => {
    setState(s => ({ ...s, tabs: s.tabs.map(t => (t.id === id ? { ...t, name: cleanName(name, t.name) } : t)) }))
  }, [])

  const tabs: TabInfo[] = useMemo(() => state.tabs.map(t => ({ id: t.id, name: t.name })), [state.tabs])
  const all = useMemo(() => state.tabs.map(t => ({ name: t.name, doc: t.doc })), [state.tabs])
  return {
    doc: current.doc, set, undo, redo, canUndo: current.past.length > 0, canRedo: current.future.length > 0,
    tabs, active: state.active, name: current.name, open, select, close, rename,
    /** Every tab's circuit, for saving them all, and the position of the open one. */
    all,
    activeIndex: state.tabs.findIndex(t => t.id === state.active),
  }
}
