/** Saving and opening circuits. A file is untrusted: everything in it is checked. */
import { MAX_CLBITS, MAX_ITEMS, MAX_QUBITS, PLACEABLE, arity, paramNames, type Doc, type Placement } from './document.ts'

export const MAX_FILE_BYTES = 1_000_000

/** Files are written as 'qclearn'. 'qweave' is the site's earlier name, and files and saved circuits made then still open. */
const FORMATS = ['qclearn', 'qweave']

export function serialize(doc: Doc): string {
  return JSON.stringify({ format: 'qclearn', version: 5, qubits: doc.qubits, clbits: doc.clbits, items: doc.items }, null, 2)
}

const fail = (): never => {
  throw new Error("That file isn't a valid QCLearn circuit.")
}
const whole = (v: unknown, low: number, high: number): v is number =>
  Number.isInteger(v) && (v as number) >= low && (v as number) <= high

/**
 * Opens circuits saved by this version and by earlier ones (versions 1 to 3). A file that uses a feature the
 * site no longer has (your own gates, named angles, conditions, noise, expected values, a removed gate) is refused.
 */
export function parse(text: string): Doc {
  if (text.length > MAX_FILE_BYTES) fail()
  let data: any
  try {
    data = JSON.parse(text)
  } catch {
    fail()
  }
  if (!FORMATS.includes(data?.format) || ![1, 2, 3, 4, 5].includes(data.version) || !whole(data.qubits, 1, MAX_QUBITS)) fail()
  if (!Array.isArray(data.items) || data.items.length > MAX_ITEMS) fail()
  if (data.version >= 2 && data.version <= 3) {
    const { angles, gates, observables, noise } = data
    const noAngles = typeof angles === 'object' && angles !== null && !Array.isArray(angles) && Object.keys(angles).length === 0
    if (!noAngles || !Array.isArray(gates) || gates.length || !Array.isArray(observables) || observables.length) fail()
    if (data.version === 3 && noise?.on !== false) fail()
  }
  const version5 = data.version === 5
  if (version5 && !whole(data.clbits, 0, MAX_CLBITS)) fail()
  if (data.version >= 4 && Object.keys(data).some(k => !['format', 'version', 'qubits', 'items', ...(version5 ? ['clbits'] : [])].includes(k))) fail()

  const ids = new Set<string>()
  const used = new Map<number, [number, number][]>()
  const items: Placement[] = data.items.map((item: any) => {
    const { id, column, name, wires, params, clbit, ...extra } = item ?? {}
    if (Object.keys(extra).length) fail()
    if (typeof id !== 'string' || !id || ids.has(id) || !PLACEABLE.includes(name)) fail()
    if (!whole(column, 0, MAX_ITEMS - 1) || !Array.isArray(wires) || !Array.isArray(params)) fail()
    // A barrier may cover any number of wires, at least one.
    const rightCount = name === 'barrier' ? wires.length >= 1 : wires.length === arity(name, data.qubits)
    if (!rightCount || new Set(wires).size !== wires.length || !wires.every((w: unknown) => whole(w, 0, data.qubits - 1))) fail()
    if (params.length !== paramNames(name).length || !params.every((p: unknown) => typeof p === 'number' && Number.isFinite(p))) fail()
    // A measure in a version 5 file names its classical wire; no other gate has one.
    if (version5 && name === 'measure' ? !whole(clbit, 0, data.clbits - 1) : clbit !== undefined) fail()
    ids.add(id)
    const low = Math.min(...wires)
    const high = Math.max(...wires)
    const spans = used.get(column) ?? []
    if (spans.some(([a, b]) => low <= b && a <= high)) fail()
    used.set(column, [...spans, [low, high]])
    return name === 'measure' ? { id, column, name, wires: [...wires], params: [...params], clbit: version5 ? clbit : wires[0] } : { id, column, name, wires: [...wires], params: [...params] }
  })
  // Before version 5 a measure wrote to the classical bit with its wire's number, and every qubit had one.
  const clbits = version5 ? data.clbits : items.some(i => i.name === 'measure') ? data.qubits : 0
  return { qubits: data.qubits, clbits, items }
}
