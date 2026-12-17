import { QuantumCircuit } from './circuit.ts'
import { c, mul, type Complex } from './complex.ts'
import { QiskitError } from './errors.ts'
import { Instruction } from './instruction.ts'
import { applyInstruction, turn } from './kernels.ts'
import { random } from './random.ts'

export const MAX_QUBITS = 8

export function checkSize(numQubits: number): void {
  if (numQubits > MAX_QUBITS)
    throw new QiskitError(`simulation is limited to ${MAX_QUBITS} qubits; this circuit has ${numQubits}`)
}

/** Probabilities of the listed qubits only, with qargs[0] as bit 0 of the result's index. */
export function marginal(probabilities: ArrayLike<number>, numQubits: number, qargs: number[] | null): number[] {
  if (qargs === null) return Array.from(probabilities)
  checkQargs(qargs, numQubits)
  const result = new Array<number>(1 << qargs.length).fill(0)
  for (let i = 0; i < probabilities.length; i++) {
    let j = 0
    for (let k = 0; k < qargs.length; k++) if (i & (1 << qargs[k])) j |= 1 << k
    result[j] += probabilities[i]
  }
  return result
}

export function checkQargs(qargs: number[], numQubits: number): void {
  if (qargs.some(q => !Number.isInteger(q) || q < 0 || q >= numQubits) || new Set(qargs).size !== qargs.length)
    throw new QiskitError(`qargs must be distinct qubit numbers from 0 to ${numQubits - 1}`)
}

export const label = (index: number, width: number) => index.toString(2).padStart(width, '0')

type Parts = { re: Float64Array; im: Float64Array }
export type StatevectorInput = (Complex | number)[] | Statevector | Parts

/** A pure state of n qubits, like Qiskit's quantum_info.Statevector. */
export class Statevector {
  readonly num_qubits: number
  readonly #re: Float64Array
  readonly #im: Float64Array
  #next: () => number = random()

  constructor(data: StatevectorInput) {
    let re: Float64Array
    let im: Float64Array
    if (data instanceof Statevector) {
      re = data.#re.slice()
      im = data.#im.slice()
    } else if (Array.isArray(data)) {
      re = Float64Array.from(data, v => (typeof v === 'number' ? v : v.re))
      im = Float64Array.from(data, v => (typeof v === 'number' ? 0 : v.im))
    } else ({ re, im } = data as Parts)
    const n = Math.log2(re.length)
    if (!re.length || !Number.isInteger(n) || n < 1) throw new QiskitError('a state needs 2^n amplitudes, with n at least 1')
    checkSize(n)
    if (!re.every(Number.isFinite) || !im.every(Number.isFinite)) throw new QiskitError('amplitudes must be finite')
    this.num_qubits = n
    this.#re = re
    this.#im = im
  }

  /** The state a circuit without measurements produces from all zeros. */
  static from_instruction(circuit: QuantumCircuit | Instruction): Statevector {
    const source = circuit instanceof QuantumCircuit ? circuit : new QuantumCircuit(circuit.numQubits).append(circuit, [...Array(circuit.numQubits).keys()])
    checkSize(source.num_qubits)
    if (source.num_qubits < 1) throw new QiskitError('a state needs at least one qubit')
    const re = new Float64Array(1 << source.num_qubits)
    const im = new Float64Array(re.length)
    re[0] = 1
    applyCircuit(re, im, source, [...Array(source.num_qubits).keys()])
    return new Statevector({ re, im })
  }
  static from_circuit(circuit: QuantumCircuit): Statevector {
    return Statevector.from_instruction(circuit)
  }

  /** From a label such as "01+-rl", leftmost character on the highest qubit. */
  static from_label(text: string): Statevector {
    const states: Record<string, [number, number][]> = {
      '0': [[1, 0], [0, 0]], '1': [[0, 0], [1, 0]], '+': [[Math.SQRT1_2, 0], [Math.SQRT1_2, 0]],
      '-': [[Math.SQRT1_2, 0], [-Math.SQRT1_2, 0]], r: [[Math.SQRT1_2, 0], [0, Math.SQRT1_2]], l: [[Math.SQRT1_2, 0], [0, -Math.SQRT1_2]],
    }
    if (!text || ![...text].every(ch => ch in states)) throw new QiskitError('a label uses only 0, 1, +, -, r and l')
    let amplitudes: Complex[] = [c(1)]
    for (const ch of text) amplitudes = amplitudes.flatMap(a => states[ch].map(([re, im]) => mul(a, c(re, im))))
    return new Statevector(amplitudes)
  }

  static from_int(value: number, dims: number): Statevector {
    if (!Number.isInteger(dims) || dims < 2 || Math.log2(dims) % 1 !== 0) throw new QiskitError('dims must be 2^n')
    if (!Number.isInteger(value) || value < 0 || value >= dims) throw new QiskitError('the number does not fit in dims')
    const re = new Float64Array(dims)
    re[value] = 1
    return new Statevector({ re, im: new Float64Array(dims) })
  }

  get data(): Complex[] {
    return Array.from(this.#re, (re, i) => ({ re, im: this.#im[i] }))
  }
  get dim(): number {
    return this.#re.length
  }
  dims(): number[] {
    return Array(this.num_qubits).fill(2)
  }
  get atol(): number {
    return 1e-8
  }
  get rtol(): number {
    return 1e-5
  }
  copy(): Statevector {
    return new Statevector(this)
  }
  /** Seeds the random numbers used for sampling and measuring. */
  seed(value: number): void {
    this.#next = random(value)
  }

  probabilities(qargs: number[] | null = null, decimals: number | null = null): number[] {
    const full = this.#re.map((re, i) => re * re + this.#im[i] * this.#im[i])
    const result = marginal(full, this.num_qubits, qargs)
    return decimals === null ? result : result.map(p => Number(p.toFixed(decimals)))
  }

  probabilities_dict(qargs: number[] | null = null, decimals: number | null = null): Record<string, number> {
    const width = qargs ? qargs.length : this.num_qubits
    const result: Record<string, number> = {}
    this.probabilities(qargs, decimals).forEach((p, i) => {
      if (p > 1e-16) result[label(i, width)] = p
    })
    return result
  }

  to_dict(decimals: number | null = null): Record<string, Complex> {
    const result: Record<string, Complex> = {}
    const round = (v: number) => (decimals === null ? v : Number(v.toFixed(decimals)))
    this.#re.forEach((re, i) => {
      if (re !== 0 || this.#im[i] !== 0) result[label(i, this.num_qubits)] = c(round(re), round(this.#im[i]))
    })
    return result
  }

  conjugate(): Statevector {
    return new Statevector({ re: this.#re.slice(), im: this.#im.map(v => -v) })
  }

  /** this ⊗ other: `other` takes the low qubits. */
  tensor(other: Statevector): Statevector {
    const n = other.dim
    const re = new Float64Array(this.dim * n)
    const im = new Float64Array(re.length)
    for (let a = 0; a < this.dim; a++)
      for (let b = 0; b < n; b++) {
        re[a * n + b] = this.#re[a] * other.#re[b] - this.#im[a] * other.#im[b]
        im[a * n + b] = this.#re[a] * other.#im[b] + this.#im[a] * other.#re[b]
      }
    return new Statevector({ re, im })
  }
  expand(other: Statevector): Statevector {
    return other.tensor(this)
  }

  reverse_qargs(): Statevector {
    const n = this.num_qubits
    const re = new Float64Array(this.dim)
    const im = new Float64Array(this.dim)
    for (let i = 0; i < this.dim; i++) {
      let j = 0
      for (let bit = 0; bit < n; bit++) if (i & (1 << bit)) j |= 1 << (n - 1 - bit)
      re[j] = this.#re[i]
      im[j] = this.#im[i]
    }
    return new Statevector({ re, im })
  }

  /** The state after a circuit or gate acts on `qargs` (all qubits by default). */
  evolve(other: QuantumCircuit | Instruction, qargs: number[] | null = null): Statevector {
    const wires = qargs ?? [...Array(this.num_qubits).keys()]
    checkQargs(wires, this.num_qubits)
    const re = this.#re.slice()
    const im = this.#im.slice()
    if (other instanceof QuantumCircuit) {
      if (other.num_qubits !== wires.length) throw new QiskitError('the circuit needs as many qargs as it has qubits')
      applyCircuit(re, im, other, wires)
    } else if (other instanceof Instruction) {
      if (other.numQubits !== wires.length) throw new QiskitError('the gate needs as many qargs as it has qubits')
      applyInstruction(re, im, other, wires)
    } else throw new QiskitError('evolve takes a circuit or a gate')
    return new Statevector({ re, im })
  }

  /** ⟨this|other⟩ */
  inner(other: Statevector): Complex {
    if (other.dim !== this.dim) throw new QiskitError('the states have different sizes')
    let re = 0
    let im = 0
    for (let i = 0; i < this.dim; i++) {
      re += this.#re[i] * other.#re[i] + this.#im[i] * other.#im[i]
      im += this.#re[i] * other.#im[i] - this.#im[i] * other.#re[i]
    }
    return c(re, im)
  }

  trace(): number {
    return this.probabilities().reduce((a, b) => a + b, 0)
  }
  purity(): number {
    return this.trace() ** 2
  }
  is_valid(atol = 1e-8, rtol = 1e-5): boolean {
    return Math.abs(this.trace() - 1) <= atol + rtol
  }
  /** Equal up to a global phase. */
  equiv(other: Statevector, rtol = 1e-5, atol = 1e-8): boolean {
    if (other.dim !== this.dim) return false
    const overlap = this.inner(other)
    const norm = Math.hypot(overlap.re, overlap.im)
    if (norm < 1e-300) return this.trace() + other.trace() < atol
    const phase = c(overlap.re / norm, -overlap.im / norm)
    // Rotate other by the conjugate of its overlap phase, which lines it up with this.
    for (let i = 0; i < this.dim; i++) {
      const o = mul(c(other.#re[i], other.#im[i]), phase)
      if (Math.hypot(this.#re[i] - o.re, this.#im[i] - o.im) > atol + rtol * Math.hypot(o.re, o.im)) return false
    }
    return true
  }

  sample_memory(shots: number, qargs: number[] | null = null): string[] {
    if (!Number.isInteger(shots) || shots < 1) throw new QiskitError('shots must be a whole number of at least 1')
    const width = qargs ? qargs.length : this.num_qubits
    const probabilities = this.probabilities(qargs)
    const cumulative: number[] = []
    probabilities.reduce((sum, p, i) => (cumulative[i] = sum + p), 0)
    const total = cumulative[cumulative.length - 1]
    return Array.from({ length: shots }, () => {
      const target = this.#next() * total
      let low = 0
      let high = cumulative.length - 1
      while (low < high) {
        const middle = (low + high) >> 1
        if (cumulative[middle] > target) high = middle
        else low = middle + 1
      }
      return label(low, width)
    })
  }
  sample_counts(shots: number, qargs: number[] | null = null): Record<string, number> {
    const counts: Record<string, number> = {}
    for (const outcome of this.sample_memory(shots, qargs)) counts[outcome] = (counts[outcome] ?? 0) + 1
    return counts
  }

  /** Measures `qargs` (all by default): the outcome, and the state it leaves. */
  measure(qargs: number[] | null = null): [string, Statevector] {
    const wires = qargs ?? [...Array(this.num_qubits).keys()]
    const [outcome] = this.sample_memory(1, wires)
    const value = parseInt(outcome, 2)
    let mask = 0
    let wanted = 0
    wires.forEach((wire, k) => {
      mask |= 1 << wire
      if (value & (1 << k)) wanted |= 1 << wire
    })
    const re = this.#re.slice()
    const im = this.#im.slice()
    let norm = 0
    for (let i = 0; i < re.length; i++) {
      if ((i & mask) === wanted) norm += re[i] * re[i] + im[i] * im[i]
      else (re[i] = 0), (im[i] = 0)
    }
    const scale = 1 / Math.sqrt(norm)
    for (let i = 0; i < re.length; i++) (re[i] *= scale), (im[i] *= scale)
    return [outcome, new Statevector({ re, im })]
  }

  /** Resets qubits to 0, by measuring them and flipping those that read 1. */
  reset(qargs: number[] | null = null): Statevector {
    const wires = qargs ?? [...Array(this.num_qubits).keys()]
    const [outcome, state] = this.measure(wires)
    const flips = wires.filter((_, k) => parseInt(outcome, 2) & (1 << k))
    const re = state.#re
    const im = state.#im
    for (const wire of flips) {
      const bit = 1 << wire
      for (let i = 0; i < re.length; i++)
        if (!(i & bit)) {
          ;[re[i], re[i | bit]] = [re[i | bit], re[i]]
          ;[im[i], im[i | bit]] = [im[i | bit], im[i]]
        }
    }
    return state
  }
}

/** Runs a measurement-free circuit on the amplitudes, its qubit i on wire `wires[i]`. */
export function applyCircuit(re: Float64Array, im: Float64Array, circuit: QuantumCircuit, wires: number[]): void {
  for (const { operation, qubits } of circuit.data) {
    if (operation.name === 'measure' || operation.name === 'reset')
      throw new QiskitError(`a state vector cannot be built from a circuit with ${operation.name}`)
    applyInstruction(re, im, operation, qubits.map(q => wires[circuit.find_bit(q).index]))
  }
  turn(re, im, circuit.global_phase)
}
