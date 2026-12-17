import { checkInstruction } from './check.ts'
import { QiskitError } from './errors.ts'
import * as gates from './gates.ts'
import { Instruction } from './instruction.ts'

export class Qubit {
  readonly kind = 'qubit'
}
export class Clbit {
  readonly kind = 'clbit'
}

/** A named group of bits. `register[i]` is its i-th bit. */
class Register<B> implements Iterable<B> {
  readonly name: string
  readonly size: number
  readonly bits: B[];
  [index: number]: B

  constructor(size: number, name: string, make: () => B) {
    if (!Number.isInteger(size) || size < 0) throw new QiskitError('a register size must be a whole number')
    this.name = name
    this.size = size
    this.bits = Array.from({ length: size }, make)
    this.bits.forEach((bit, index) => (this[index] = bit))
  }

  get length() {
    return this.size
  }

  [Symbol.iterator]() {
    return this.bits[Symbol.iterator]()
  }
}

let qregCount = 0
let cregCount = 0
let circuitCount = 0

const notDirective = (i: CircuitInstruction) => i.operation.name !== 'barrier'
function needFunction(filter: unknown) {
  if (typeof filter !== 'function') throw new QiskitError('the filter must be a function of an instruction')
}

export interface CircuitOptions {
  name?: string
  global_phase?: number
}

export class QuantumRegister extends Register<Qubit> {
  constructor(size: number, name = `q${qregCount++}`) {
    super(size, name, () => new Qubit())
  }
}
export class ClassicalRegister extends Register<Clbit> {
  constructor(size: number, name = `c${cregCount++}`) {
    super(size, name, () => new Clbit())
  }
}

export type QubitSpec = number | Qubit | QuantumRegister | QubitSpec[]
export type ClbitSpec = number | Clbit | ClassicalRegister | ClbitSpec[]

export interface CircuitInstruction {
  readonly operation: Instruction
  readonly qubits: Qubit[]
  readonly clbits: Clbit[]
}

function resolve<B>(spec: unknown, bits: B[], kind: string): B[] {
  if (Array.isArray(spec)) return spec.flatMap(item => resolve(item, bits, kind))
  if (spec instanceof Register) return spec.bits.flatMap(bit => resolve(bit, bits, kind))
  if (typeof spec === 'number') {
    const index = spec < 0 ? bits.length + spec : spec
    if (!Number.isInteger(index) || index < 0 || index >= bits.length)
      throw new QiskitError(`${kind} index ${spec} is out of range`)
    return [bits[index]]
  }
  if (!bits.includes(spec as B)) throw new QiskitError(`that ${kind} is not in this circuit`)
  return [spec as B]
}

/** Qiskit's broadcasting: every argument has one bit, or all the longer ones have the same length. */
function broadcast<T>(args: T[][]): T[][] {
  const length = Math.max(1, ...args.map(a => a.length))
  if (args.some(a => a.length !== 1 && a.length !== length)) throw new QiskitError('arguments have mismatched lengths')
  return Array.from({ length }, (_, i) => args.map(a => (a.length === 1 ? a[0] : a[i])))
}

export class QuantumCircuit {
  readonly qubits: Qubit[] = []
  readonly clbits: Clbit[] = []
  readonly qregs: QuantumRegister[] = []
  readonly cregs: ClassicalRegister[] = []
  data: CircuitInstruction[] = []
  name: string
  metadata: Record<string, unknown> = {}
  #globalPhase = 0

  constructor(...given: (number | QuantumRegister | ClassicalRegister | CircuitOptions)[]) {
    const last = given[given.length - 1]
    const options = typeof last === 'object' && !(last instanceof Register) ? (last as CircuitOptions) : {}
    const args = (options === last ? given.slice(0, -1) : given) as (number | QuantumRegister | ClassicalRegister)[]
    this.name = options.name ?? `circuit-${circuitCount++}`
    if (options.global_phase !== undefined) this.global_phase = options.global_phase
    if (args.every(a => typeof a === 'number')) {
      const [numQubits = 0, numClbits = 0, ...extra] = args as number[]
      if (extra.length) throw new QiskitError('expected at most a qubit count and a clbit count')
      if (numQubits) this.add_register(new QuantumRegister(numQubits, 'q'))
      if (numClbits) this.add_register(new ClassicalRegister(numClbits, 'c'))
    } else {
      for (const register of args) {
        if (typeof register === 'number') throw new QiskitError('give either bit counts or registers, not both')
        this.add_register(register)
      }
    }
  }

  add_register(register: QuantumRegister | ClassicalRegister): void {
    if ([...this.qregs, ...this.cregs].some(r => r.name === register.name))
      throw new QiskitError(`register name "${register.name}" is already used`)
    if (register instanceof QuantumRegister) {
      this.qregs.push(register)
      this.qubits.push(...register.bits)
    } else {
      this.cregs.push(register)
      this.clbits.push(...register.bits)
    }
  }

  get num_qubits() {
    return this.qubits.length
  }
  get num_clbits() {
    return this.clbits.length
  }
  get global_phase() {
    return this.#globalPhase
  }
  set global_phase(angle: number) {
    if (!Number.isFinite(angle)) throw new QiskitError('the global phase must be a finite number')
    const turn = 2 * Math.PI
    this.#globalPhase = ((angle % turn) + turn) % turn
  }

  find_bit(bit: Qubit | Clbit): { index: number } {
    const index = (bit instanceof Qubit ? (this.qubits as object[]) : (this.clbits as object[])).indexOf(bit)
    if (index < 0) throw new QiskitError('that bit is not in this circuit')
    return { index }
  }

  append(operation: Instruction, qargs: QubitSpec[] = [], cargs: ClbitSpec[] = []): this {
    if (qargs.length !== operation.numQubits || cargs.length !== operation.numClbits)
      throw new QiskitError(`${operation.name} takes ${operation.numQubits} qubit(s) and ${operation.numClbits} clbit(s)`)
    checkInstruction(operation)
    const qubits = qargs.map(a => resolve(a, this.qubits, 'qubit'))
    const clbits = cargs.map(a => resolve(a, this.clbits, 'clbit'))
    // Every broadcast target is checked before the first one is added.
    const added = broadcast<Qubit | Clbit>([...qubits, ...clbits]).map(row => {
      const q = row.slice(0, qubits.length) as Qubit[]
      if (new Set(q).size !== q.length) throw new QiskitError(`${operation.name} was given the same qubit twice`)
      return { operation, qubits: q, clbits: row.slice(qubits.length) as Clbit[] }
    })
    for (const instruction of added) this.data.push(instruction)
    return this
  }

  measure(qubit: QubitSpec, clbit: ClbitSpec): this {
    const q = resolve(qubit, this.qubits, 'qubit')
    const c = resolve(clbit, this.clbits, 'clbit')
    if (!c.length || (q.length !== c.length && q.length !== 1))
      throw new QiskitError('measure needs as many clbits as qubits, or a single qubit')
    const operation = new Instruction('measure', 1, 1)
    c.forEach((bit, i) => this.data.push({ operation, qubits: [q.length === 1 ? q[0] : q[i]], clbits: [bit] }))
    return this
  }

  measure_all(): this {
    let name = 'meas'
    for (let i = 0; [...this.qregs, ...this.cregs].some(r => r.name === name); i++) name = `meas${i}`
    const register = new ClassicalRegister(this.num_qubits, name)
    this.add_register(register)
    this.barrier()
    this.qubits.forEach((qubit, i) => this.measure(qubit, register[i]))
    return this
  }

  reset(qubit: QubitSpec): this {
    return this.append(new Instruction('reset', 1), [qubit])
  }

  barrier(...qubits: QubitSpec[]): this {
    const resolved = resolve(qubits.length ? qubits : [...this.qubits], this.qubits, 'qubit')
    const unique = [...new Set(resolved)]
    this.data.push({ operation: new Instruction('barrier', unique.length), qubits: unique, clbits: [] })
    return this
  }

  copy(): QuantumCircuit {
    const copy = new QuantumCircuit(...this.qregs, ...this.cregs)
    copy.data = [...this.data]
    copy.global_phase = this.global_phase
    copy.name = this.name
    copy.metadata = { ...this.metadata }
    return copy
  }

  // ------------------------------------------------------------ information

  /** The number of instructions, not counting barriers, or those the filter accepts. */
  size(filter: (instruction: CircuitInstruction) => boolean = notDirective): number {
    needFunction(filter)
    return this.data.filter(filter).length
  }

  /** The length of the longest chain of instructions that share a qubit or a clbit. */
  depth(filter: (instruction: CircuitInstruction) => boolean = notDirective): number {
    needFunction(filter)
    const level = new Map<Qubit | Clbit, number>()
    let deepest = 0
    for (const instruction of this.data) {
      // Instructions the filter rejects still make their bits wait for each other, but add no depth.
      const bits = [...instruction.qubits, ...instruction.clbits]
      const here = (filter(instruction) ? 1 : 0) + Math.max(0, ...bits.map(b => level.get(b) ?? 0))
      bits.forEach(b => level.set(b, here))
      deepest = Math.max(deepest, here)
    }
    return deepest
  }

  width(): number {
    return this.num_qubits + this.num_clbits
  }

  /** How many times each instruction name occurs, most frequent first. */
  count_ops(): Record<string, number> {
    const counts = new Map<string, number>()
    for (const { operation } of this.data) counts.set(operation.name, (counts.get(operation.name) ?? 0) + 1)
    return Object.fromEntries([...counts].sort((a, b) => b[1] - a[1]))
  }

  num_nonlocal_gates(): number {
    return this.data.filter(i => notDirective(i) && i.operation.numQubits > 1).length
  }
}

/** One method per standard gate that Qiskit's QuantumCircuit has: angles first, then wires. */
export interface QuantumCircuit {
  id(qubit: QubitSpec): this
  x(qubit: QubitSpec): this
  y(qubit: QubitSpec): this
  z(qubit: QubitSpec): this
  h(qubit: QubitSpec): this
  s(qubit: QubitSpec): this
  sdg(qubit: QubitSpec): this
  t(qubit: QubitSpec): this
  tdg(qubit: QubitSpec): this
  sx(qubit: QubitSpec): this
  sxdg(qubit: QubitSpec): this
  rx(theta: number, qubit: QubitSpec): this
  ry(theta: number, qubit: QubitSpec): this
  rz(phi: number, qubit: QubitSpec): this
  p(theta: number, qubit: QubitSpec): this
  r(theta: number, phi: number, qubit: QubitSpec): this
  u(theta: number, phi: number, lam: number, qubit: QubitSpec): this
  cx(control: QubitSpec, target: QubitSpec): this
  cy(control: QubitSpec, target: QubitSpec): this
  cz(control: QubitSpec, target: QubitSpec): this
  ch(control: QubitSpec, target: QubitSpec): this
  cs(control: QubitSpec, target: QubitSpec): this
  csdg(control: QubitSpec, target: QubitSpec): this
  csx(control: QubitSpec, target: QubitSpec): this
  swap(qubit1: QubitSpec, qubit2: QubitSpec): this
  iswap(qubit1: QubitSpec, qubit2: QubitSpec): this
  dcx(qubit1: QubitSpec, qubit2: QubitSpec): this
  ecr(qubit1: QubitSpec, qubit2: QubitSpec): this
  cp(theta: number, control: QubitSpec, target: QubitSpec): this
  crx(theta: number, control: QubitSpec, target: QubitSpec): this
  cry(theta: number, control: QubitSpec, target: QubitSpec): this
  crz(theta: number, control: QubitSpec, target: QubitSpec): this
  cu(theta: number, phi: number, lam: number, gamma: number, control: QubitSpec, target: QubitSpec): this
  rxx(theta: number, qubit1: QubitSpec, qubit2: QubitSpec): this
  ryy(theta: number, qubit1: QubitSpec, qubit2: QubitSpec): this
  rzz(theta: number, qubit1: QubitSpec, qubit2: QubitSpec): this
  rzx(theta: number, qubit1: QubitSpec, qubit2: QubitSpec): this
  ccx(control1: QubitSpec, control2: QubitSpec, target: QubitSpec): this
  ccz(control1: QubitSpec, control2: QubitSpec, target: QubitSpec): this
  cswap(control: QubitSpec, target1: QubitSpec, target2: QubitSpec): this
  rccx(control1: QubitSpec, control2: QubitSpec, target: QubitSpec): this
  rcccx(control1: QubitSpec, control2: QubitSpec, control3: QubitSpec, target: QubitSpec): this
}

for (const spec of gates.STANDARD_GATES.values()) {
  if (!spec.method) continue
  const Gate = (gates as unknown as Record<string, new (...p: number[]) => Instruction>)[spec.className]
  const count = spec.params.length
  Object.defineProperty(QuantumCircuit.prototype, spec.method, {
    configurable: true,
    writable: true,
    value(this: QuantumCircuit, ...args: (number | QubitSpec)[]) {
      return this.append(new Gate(...(args.slice(0, count) as number[])), args.slice(count) as QubitSpec[])
    },
  })
}
