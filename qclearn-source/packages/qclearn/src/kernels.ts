/** Applies gates to a state vector in place. */
import { checkInstruction } from './check.ts'
import { QiskitError } from './errors.ts'
import type { Matrix } from './complex.ts'
import { Gate } from './gate.ts'
import { STANDARD_GATES } from './gates.ts'
import type { Instruction } from './instruction.ts'

const EPSILON = 1e-15
const DOES_NOTHING = new Set(['barrier', 'id'])

export function applyInstruction(re: Float64Array, im: Float64Array, op: Instruction, wires: number[]): void {
  checkInstruction(op)
  if (DOES_NOTHING.has(op.name)) return
  const spec = STANDARD_GATES.get(op.name)
  if (spec && op instanceof Gate) return applyMatrix(re, im, spec.matrix(op.params), wires)
  throw new QiskitError(`cannot simulate "${op.name}" here`)
}

/** Multiplies the whole state by e^(i angle). */
export function turn(re: Float64Array, im: Float64Array, angle: number) {
  if (angle === 0) return
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  for (let i = 0; i < re.length; i++) [re[i], im[i]] = [re[i] * cos - im[i] * sin, re[i] * sin + im[i] * cos]
}

export function applyMatrix(re: Float64Array, im: Float64Array, matrix: Matrix, wires: number[]): void {
  if (wires.length === 1) return applyOne(re, im, matrix, wires[0])

  // Only the sub-states the gate actually changes are visited, which makes
  // controlled and diagonal gates cheap without special cases.
  const active: number[] = []
  matrix.forEach((row, r) => {
    const unchanged = row.every((v, col) => Math.abs(v.re - (r === col ? 1 : 0)) < EPSILON && Math.abs(v.im) < EPSILON)
    if (!unchanged) active.push(r)
  })
  const size = active.length
  if (!size) return
  const offsets = active.map(sub => wires.reduce((sum, wire, bit) => (sub & (1 << bit) ? sum | (1 << wire) : sum), 0))
  const rows = active.map(r => {
    const columns: number[] = []
    const real: number[] = []
    const imag: number[] = []
    active.forEach((col, position) => {
      const v = matrix[r][col]
      if (Math.abs(v.re) > EPSILON || Math.abs(v.im) > EPSILON) {
        columns.push(position)
        real.push(v.re)
        imag.push(v.im)
      }
    })
    return { columns, real, imag }
  })

  const sorted = [...wires].sort((a, b) => a - b)
  const inRe = new Float64Array(size)
  const inIm = new Float64Array(size)
  const count = re.length >> wires.length
  for (let i = 0; i < count; i++) {
    // Spread the bits of i around the gate's wires.
    let base = i
    for (const wire of sorted) base = ((base >> wire) << (wire + 1)) | (base & ((1 << wire) - 1))
    for (let a = 0; a < size; a++) {
      inRe[a] = re[base | offsets[a]]
      inIm[a] = im[base | offsets[a]]
    }
    for (let a = 0; a < size; a++) {
      const { columns, real, imag } = rows[a]
      let sumRe = 0
      let sumIm = 0
      for (let k = 0; k < columns.length; k++) {
        const col = columns[k]
        sumRe += real[k] * inRe[col] - imag[k] * inIm[col]
        sumIm += real[k] * inIm[col] + imag[k] * inRe[col]
      }
      re[base | offsets[a]] = sumRe
      im[base | offsets[a]] = sumIm
    }
  }
}

/** The common case, written out so the JavaScript engine can optimise it. */
function applyOne(re: Float64Array, im: Float64Array, m: { re: number; im: number }[][], wire: number) {
  const [{ re: ar, im: ai }, { re: br, im: bi }] = m[0]
  const [{ re: cr, im: ci }, { re: dr, im: di }] = m[1]
  const step = 1 << wire
  for (let start = 0; start < re.length; start += step << 1) {
    for (let i = start; i < start + step; i++) {
      const j = i + step
      const xr = re[i]
      const xi = im[i]
      const yr = re[j]
      const yi = im[j]
      re[i] = ar * xr - ai * xi + br * yr - bi * yi
      im[i] = ar * xi + ai * xr + br * yi + bi * yr
      re[j] = cr * xr - ci * xi + dr * yr - di * yi
      im[j] = cr * xi + ci * xr + dr * yi + di * yr
    }
  }
}
