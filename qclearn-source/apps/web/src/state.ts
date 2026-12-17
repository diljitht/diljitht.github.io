/** What the state is at a point of the circuit, and how to show it. All pure, so it is easy to test. */
import { Statevector, type Complex } from 'qclearn'
import { ordered, toCircuit, type Doc } from './document.ts'

export const MAX_TERMS = 8
const TINY = 1e-9

export type StateAt = { state: Complex[] | null; /** Furthest column the probe may be at, when a measure stops it. */ limit: number | null; note: string | null }

/** The column of the first measure or reset: the probe cannot go past it. */
export function stopColumn(doc: Doc): number | null {
  return ordered(doc).find(i => i.name === 'measure' || i.name === 'reset')?.column ?? null
}

/** The exact state after every gate in a column before `column`. */
export function stateAt(doc: Doc, column: number): StateAt {
  const limit = stopColumn(doc)
  const at = limit === null ? column : Math.min(column, limit)
  const kept = doc.items.filter(i => i.column < at && i.name !== 'barrier')
  const state = Statevector.from_instruction(toCircuit({ ...doc, items: kept })).data
  return {
    state,
    limit,
    note: limit !== null && column > limit ? 'The state depends on measurement results, so it is shown only before the first measure or reset.' : null,
  }
}

const bitsOf = (index: number, qubits: number) => index.toString(2).padStart(qubits, '0')
const abs = (z: Complex) => Math.hypot(z.re, z.im)

type Term = { bits: string; size: number; phase: number }
function terms(state: Complex[], qubits: number): Term[] {
  return state.flatMap((z, i) => (abs(z) > TINY ? [{ bits: bitsOf(i, qubits), size: abs(z), phase: Math.atan2(z.im, z.re) }] : []))
}

/** √(n/d) written as LaTeX, or null when it is not a small fraction. */
function sizeLatex(size: number): string | null {
  const p = size * size
  if (Math.abs(p - 1) < TINY) return ''
  for (let d = 1; d <= 16; d++) {
    const n = Math.round(p * d)
    if (n >= 1 && Math.abs(p * d - n) < TINY) {
      const root = (x: number) => (Number.isInteger(Math.sqrt(x)) ? String(Math.sqrt(x)) : null)
      const top = root(n)
      const bottom = root(d)
      if (n === 1 && bottom) return `\\frac{1}{${bottom}}`
      if (n === 1) return `\\frac{1}{\\sqrt{${d}}}`
      if (top && bottom) return `\\frac{${top}}{${bottom}}`
      return `\\frac{${top ?? `\\sqrt{${n}}`}}{${bottom ?? `\\sqrt{${d}}`}}`
    }
  }
  return null
}

const FRACTIONS = [1, 2, 3, 4, 6, 8, 12]
/** The phase as a multiple k/d of π, when it is one. */
function turns(phase: number): [number, number] | null {
  for (const d of FRACTIONS) {
    const k = Math.round((phase / Math.PI) * d)
    if (Math.abs((phase / Math.PI) * d - k) < 1e-9) return [k, d]
  }
  return null
}

/** Sign and factor for a phase: ['+', ''] for 0, ['-', ''] for π, ['+', 'i'] for π/2 ... */
function phaseLatex(phase: number): [string, string] {
  const t = turns(phase)
  if (!t) return ['+', `e^{i\\,${Number(phase.toFixed(3))}}`]
  const [k, d] = t
  if (k === 0) return ['+', '']
  if (k === d || k === -d) return ['-', '']
  if (k * 2 === d) return ['+', 'i']
  if (k * 2 === -d) return ['-', 'i']
  const g = (a: number, b: number): number => (b ? g(b, a % b) : Math.abs(a))
  const div = g(k, d)
  const [n, m] = [k / div, d / div]
  const top = n === 1 ? '\\pi' : n === -1 ? '-\\pi' : `${n}\\pi`
  return ['+', `e^{i\\frac{${top}}{${m}}}`]
}

export function diracLatex(state: Complex[], qubits: number): { latex: string; hidden: number } {
  let all = terms(state, qubits)
  const hidden = Math.max(0, all.length - MAX_TERMS)
  if (hidden) {
    const keep = new Set([...all].sort((a, b) => b.size - a.size).slice(0, MAX_TERMS).map(t => t.bits))
    all = all.filter(t => keep.has(t.bits))
  }
  if (!all.length) return { latex: '0', hidden: 0 }
  const ket = (t: Term) => `|${t.bits}\\rangle`
  const equal = all.length > 1 && !hidden && all.every(t => Math.abs(t.size - all[0].size) < TINY)
  const common = equal ? sizeLatex(all[0].size) : null
  const body = (t: Term, withSize: boolean): [string, string] => {
    const [sign, factor] = phaseLatex(t.phase)
    const size = withSize ? sizeLatex(t.size) ?? `${Number(t.size.toFixed(3))}` : ''
    return [sign, `${size}${factor}${ket(t)}`]
  }
  const join = (parts: [string, string][]) =>
    parts.map(([sign, text], i) => (i === 0 ? (sign === '-' ? `-${text}` : text) : ` ${sign} ${text}`)).join('')
  const sized = common !== null
  const parts = all.map(t => body(t, !sized))
  let latex = sized ? `${common}\\left(${join(parts)}\\right)` : join(parts)
  if (hidden) latex += ' + \\cdots'
  return { latex, hidden }
}

export function diracText(state: Complex[], qubits: number): { text: string; hidden: number } {
  let all = terms(state, qubits)
  const hidden = Math.max(0, all.length - MAX_TERMS)
  if (hidden) {
    const keep = new Set([...all].sort((a, b) => b.size - a.size).slice(0, MAX_TERMS).map(t => t.bits))
    all = all.filter(t => keep.has(t.bits))
  }
  if (!all.length) return { text: '0', hidden: 0 }
  const part = (t: Term): [string, string] => {
    const k = turns(t.phase)
    const size = Number(t.size.toFixed(3))
    let sign = '+'
    let phase = ''
    if (k && k[0] === 0) phase = ''
    else if (k && Math.abs(k[0]) === k[1]) sign = '-'
    else phase = `e^(i·${Number((t.phase / Math.PI).toFixed(3))}π)`
    const lead = size === 1 ? '' : `${size}`
    return [sign, `${lead}${phase}|${t.bits}⟩`]
  }
  const parts = all.map(part)
  const text = parts.map(([sign, s], i) => (i === 0 ? (sign === '-' ? `-${s}` : s) : ` ${sign} ${s}`)).join('')
  return { text: hidden ? `${text} + …` : text, hidden }
}

export type Point = { bits: string; x: number; y: number; z: number; radius: number; hue: number; probability: number }

/** Dots for the Q-sphere: latitude from the number of ones, longitude spreads equal-weight states round a ring. */
export function qsphere(state: Complex[], qubits: number): Point[] {
  const byWeight = new Map<number, number[]>()
  state.forEach((_, i) => {
    const w = i.toString(2).split('1').length - 1
    byWeight.set(w, [...(byWeight.get(w) ?? []), i])
  })
  const out: Point[] = []
  state.forEach((z, i) => {
    const probability = z.re * z.re + z.im * z.im
    if (probability < TINY) return
    const w = i.toString(2).split('1').length - 1
    const ring = byWeight.get(w)!
    const theta = qubits === 0 ? 0 : (Math.PI * w) / qubits
    const phi = ring.length === 1 ? 0 : (2 * Math.PI * ring.indexOf(i)) / ring.length
    const degrees = (Math.atan2(z.im, z.re) * 180) / Math.PI
    out.push({
      bits: bitsOf(i, qubits),
      x: Math.sin(theta) * Math.cos(phi),
      y: Math.sin(theta) * Math.sin(phi),
      z: Math.cos(theta),
      radius: 4 + 14 * Math.sqrt(probability),
      hue: (degrees + 360) % 360,
      probability,
    })
  })
  return out
}
