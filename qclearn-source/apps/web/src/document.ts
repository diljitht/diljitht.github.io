/** The circuit being edited: library instructions, each with a place on the canvas. */
import { useCallback, useState } from 'react'
import { Instruction, QuantumCircuit, STANDARD_GATES } from 'qclearn'
import * as library from 'qclearn'

/** The website keeps circuits small enough to show every state exactly. */
export const MAX_QUBITS = 8

/** Classical wires hold what measures read. Like qubits, the website keeps their number small. */
export const MAX_CLBITS = 8

/** `clbit` is only on a measure: the classical wire that receives its result. */
export type Placement = { id: string; column: number; name: string; wires: number[]; params: number[]; clbit?: number }
export type Doc = { qubits: number; /** Classical wires, c0 first. */ clbits: number; items: Placement[] }

export const MAX_ITEMS = 1000
export const emptyDoc = (): Doc => ({ qubits: 2, clbits: 0, items: [] })

/** Everything a beginner can put on the canvas. */
export const PLACEABLE: string[] = ['h', 'x', 'y', 'z', 's', 't', 'rx', 'ry', 'rz', 'cx', 'cz', 'swap', 'ccx', 'measure', 'reset', 'barrier']
const placeable = new Set(PLACEABLE)

export const paramNames = (name: string): string[] => STANDARD_GATES.get(name)?.params ?? []
/** Wires a gate connects; a barrier takes however many the circuit has. */
export const arity = (name: string, qubits: number): number =>
  name === 'barrier' ? qubits : (STANDARD_GATES.get(name)?.numQubits ?? 1)

export const isPlaceable = (name: string): boolean => placeable.has(name)

const span = (wires: number[]) => [Math.min(...wires), Math.max(...wires)]
function free(doc: Doc, wires: number[], column: number, ignore?: string): boolean {
  const [low, high] = span(wires)
  return doc.items.every(item => {
    if (item.id === ignore || item.column !== column) return true
    const [a, b] = span(item.wires)
    return high < a || low > b
  })
}
/** The first column at or right of `column` with room, or null. */
function room(doc: Doc, wires: number[], column: number, ignore?: string): number | null {
  for (let c = Math.max(0, column); c < MAX_ITEMS; c++) if (free(doc, wires, c, ignore)) return c
  return null
}

const newId = () => Math.random().toString(36).slice(2, 10)
const update = (doc: Doc, id: string, next: Placement): Doc => ({
  ...doc,
  items: doc.items.map(item => (item.id === id ? next : item)),
})

export function place(doc: Doc, name: string, wire: number, column: number): Doc {
  const size = arity(name, doc.qubits)
  if (!isPlaceable(name) || size > doc.qubits || doc.items.length >= MAX_ITEMS) return doc
  const start = Math.max(0, Math.min(wire, doc.qubits - size))
  const wires = Array.from({ length: size }, (_, i) => start + i)
  const at = room(doc, wires, column)
  if (at === null) return doc
  const params = paramNames(name).map(() => Math.PI / 2)
  const item: Placement = { id: newId(), column: at, name, wires, params }
  if (name !== 'measure') return { ...doc, items: [...doc.items, item] }
  // A measure needs somewhere to put its result: the first classical wire no other measure writes to, adding one when all are used.
  const { clbit, clbits } = nextClbit(doc)
  return { ...doc, clbits, items: [...doc.items, { ...item, clbit }] }
}

/** The classical wire a new measure should write to, and how many classical wires there are then. */
export function nextClbit(doc: Pick<Doc, 'clbits' | 'items'>): { clbit: number; clbits: number } {
  const used = new Set(doc.items.filter(i => i.name === 'measure').map(i => i.clbit))
  for (let c = 0; c < doc.clbits; c++) if (!used.has(c)) return { clbit: c, clbits: doc.clbits }
  return doc.clbits < MAX_CLBITS ? { clbit: doc.clbits, clbits: doc.clbits + 1 } : { clbit: doc.clbits - 1, clbits: doc.clbits }
}

export function addClbit(doc: Doc): Doc {
  return doc.clbits >= MAX_CLBITS ? doc : { ...doc, clbits: doc.clbits + 1 }
}

/** Removes a classical wire. Measures that wrote to it go with it, and the wires below move up. */
export function removeClbit(doc: Doc, clbit: number): Doc {
  if (clbit < 1 || clbit >= doc.clbits) return doc // c0 cannot be removed
  const items = doc.items
    .filter(i => !(i.name === 'measure' && i.clbit === clbit))
    .map(i => (i.name === 'measure' && i.clbit! > clbit ? { ...i, clbit: i.clbit! - 1 } : i))
  return { ...doc, clbits: doc.clbits - 1, items }
}

/** Sends a measure's result to another classical wire. */
export function setClbit(doc: Doc, id: string, clbit: number): Doc {
  const item = doc.items.find(i => i.id === id)
  if (!item || item.name !== 'measure' || !Number.isInteger(clbit) || clbit < 0 || clbit >= doc.clbits || item.clbit === clbit) return doc
  return update(doc, id, { ...item, clbit })
}

export function move(doc: Doc, id: string, wire: number, column: number): Doc {
  const item = doc.items.find(i => i.id === id)
  if (!item) return doc
  const [low, high] = span(item.wires)
  const delta = Math.max(-low, Math.min(wire - item.wires[0], doc.qubits - 1 - high))
  const wires = item.wires.map(w => w + delta)
  const at = room(doc, wires, column, id)
  if (at === null || (delta === 0 && at === item.column)) return doc
  return update(doc, id, { ...item, wires, column: at })
}

/** Reconnects one end of a gate. Landing on another of its own ends swaps the two. */
export function moveWire(doc: Doc, id: string, index: number, wire: number): Doc {
  const item = doc.items.find(i => i.id === id)
  if (!item || wire < 0 || wire >= doc.qubits || item.wires[index] === undefined || item.wires[index] === wire)
    return doc
  const wires = [...item.wires]
  const other = wires.indexOf(wire)
  if (other >= 0) wires[other] = wires[index]
  wires[index] = wire
  return free(doc, wires, item.column, id) ? update(doc, id, { ...item, wires }) : doc
}

export function remove(doc: Doc, id: string): Doc {
  return doc.items.some(i => i.id === id) ? { ...doc, items: doc.items.filter(i => i.id !== id) } : doc
}

export function setParam(doc: Doc, id: string, index: number, value: number): Doc {
  const item = doc.items.find(i => i.id === id)
  if (!item || item.params[index] === undefined || item.params[index] === value || !Number.isFinite(value)) return doc
  return update(doc, id, { ...item, params: item.params.map((p, i) => (i === index ? value : p)) })
}

export function addWire(doc: Doc): Doc {
  return doc.qubits >= MAX_QUBITS ? doc : { ...doc, qubits: doc.qubits + 1 }
}

export function removeWire(doc: Doc, wire: number): Doc {
  if (wire < 1 || wire >= doc.qubits) return doc // q0 cannot be removed
  const shift = (w: number) => (w > wire ? w - 1 : w)
  const items = doc.items
    // A barrier loses one wire; any other gate on the wire goes with it.
    .filter(i => (i.name === 'barrier' ? i.wires.some(w => w !== wire) : !i.wires.includes(wire)))
    .map(i => ({ ...i, wires: i.wires.filter(w => w !== wire).map(shift) }))
  return { ...doc, qubits: doc.qubits - 1, items }
}

type GateClass = new (...params: number[]) => Instruction
const classes = library as unknown as Record<string, GateClass>

export const ordered = (doc: Doc): Placement[] =>
  [...doc.items].sort((a, b) => a.column - b.column || Math.min(...a.wires) - Math.min(...b.wires))

/** The circuit. A measure writes to the classical wire it is attached to. */
export function toCircuit(doc: Doc): QuantumCircuit {
  const qc = new QuantumCircuit(doc.qubits, doc.clbits)
  for (const { name, wires, params, clbit } of ordered(doc)) {
    if (name === 'measure') qc.measure(wires[0], clbit ?? 0)
    else if (name === 'reset') qc.reset(wires[0])
    else if (name === 'barrier') qc.barrier(...wires)
    else qc.append(new classes[STANDARD_GATES.get(name)!.className](...params), wires)
  }
  return qc
}

type History = { past: Doc[]; doc: Doc; future: Doc[] }

export function useHistory(initial: Doc) {
  const [state, setState] = useState<History>({ past: [], doc: initial, future: [] })
  const set = useCallback((next: Doc) => {
    setState(s => (next === s.doc ? s : { past: [...s.past.slice(-199), s.doc], doc: next, future: [] }))
  }, [])
  const undo = useCallback(() => {
    setState(s => s.past.length ? { past: s.past.slice(0, -1), doc: s.past.at(-1)!, future: [s.doc, ...s.future] } : s)
  }, [])
  const redo = useCallback(() => {
    setState(s => s.future.length ? { past: [...s.past, s.doc], doc: s.future[0], future: s.future.slice(1) } : s)
  }, [])
  return { doc: state.doc, set, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 }
}
