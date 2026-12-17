import { QuantumCircuit } from './circuit.ts'
import { QiskitError } from './errors.ts'
import { applyInstruction } from './kernels.ts'
import { random } from './random.ts'
import { collapse, weigh, type Collapse, type State } from './collapse.ts'
import { compile, formatKey, type Step } from './program.ts'
import { checkSize } from './statevector.ts'

export interface RunOptions {
  shots?: number
  seed_simulator?: number
  /** Memory allowed for the states kept while following mid-circuit outcomes. */
  max_memory_mb?: number
}

export class Result {
  readonly #counts: Record<string, number> | null
  constructor(counts: Record<string, number> | null) {
    this.#counts = counts
  }
  get_counts(): Record<string, number> {
    if (!this.#counts) throw new QiskitError('no counts: the circuit has no measure')
    return { ...this.#counts }
  }
}

export class Job {
  readonly #result: Result
  constructor(result: Result) {
    this.#result = result
  }
  result(): Result {
    return this.#result
  }
}

const DEFAULT_MEMORY_MB = 512

/** How many state vectors fit in the memory budget. There is always room for one. */
export function maxStates(numQubits: number, maxMemoryMb = DEFAULT_MEMORY_MB): number {
  const bytesPerState = 16 * 2 ** numQubits
  return Math.max(1, Math.floor((maxMemoryMb * 2 ** 20) / bytesPerState))
}

export class Simulator {
  run(circuit: QuantumCircuit, options: RunOptions = {}): Job {
    const { shots = 1024, seed_simulator, max_memory_mb = DEFAULT_MEMORY_MB } = options
    if (!Number.isInteger(shots) || shots < 1 || shots > 100000)
      throw new QiskitError('shots must be a whole number from 1 to 100000')
    checkSize(circuit.num_qubits)
    const states = maxStates(circuit.num_qubits, max_memory_mb)
    return new Job(new Result(sample(circuit, shots, random(seed_simulator), states)))
  }
}


function sample(
  circuit: QuantumCircuit,
  shots: number,
  next: () => number,
  states: number,
): Record<string, number> | null {
  const steps = compile(circuit)
  if (!steps.some(s => s.kind === 'measure')) return null

  const counts: Record<string, number> = {}
  const record = (bits: Uint8Array, times: number) => {
    const key = formatKey(circuit, bits)
    counts[key] = (counts[key] ?? 0) + times
  }
  const state: State = {
    re: new Float64Array(1 << circuit.num_qubits),
    im: new Float64Array(1 << circuit.num_qubits),
    bits: new Uint8Array(circuit.num_clbits),
  }
  state.re[0] = 1

  if (measurementsAreLast(steps)) sampleAtEnd(steps, state, shots, next, record)
  else branch({ steps, next, record, spare: states - 1 }, 0, state, shots, [])
  return counts
}

/** True when nothing acts on a qubit after it has been measured, and there are no resets. */
function measurementsAreLast(steps: Step[]): boolean {
  const measured = new Set<number>()
  for (const step of steps) {
    if (step.kind === 'measure') measured.add(step.wire)
    else if (step.kind === 'gate') {
      if (step.wires.some(w => measured.has(w))) return false
    } else return false
  }
  return true
}

function sampleAtEnd(
  steps: Step[],
  state: State,
  shots: number,
  next: () => number,
  record: (bits: Uint8Array, times: number) => void,
) {
  const measures: { wire: number; clbit: number }[] = []
  for (const step of steps) {
    if (step.kind === 'measure') measures.push(step)
    else if (step.kind === 'gate') applyInstruction(state.re, state.im, step.operation, step.wires)
  }
  const cumulative = new Float64Array(state.re.length)
  let sum = 0
  for (let i = 0; i < cumulative.length; i++) {
    sum += state.re[i] * state.re[i] + state.im[i] * state.im[i]
    cumulative[i] = sum
  }
  const drawn = new Map<number, number>()
  for (let shot = 0; shot < shots; shot++) {
    const target = next() * sum
    let low = 0
    let high = cumulative.length - 1
    while (low < high) {
      const middle = (low + high) >> 1
      if (cumulative[middle] > target) high = middle
      else low = middle + 1
    }
    drawn.set(low, (drawn.get(low) ?? 0) + 1)
  }
  for (const [index, times] of drawn) {
    for (const { wire, clbit } of measures) state.bits[clbit] = (index >> wire) & 1
    record(state.bits, times)
  }
}

type Walk = {
  steps: Step[]
  next: () => number
  record: (bits: Uint8Array, times: number) => void
  /** How many more copies of the state may be held. */
  spare: number
}

/** Runs gates until the next measure or reset, or the end. Returns where it stopped. */
function advance(steps: Step[], state: State, start: number): number {
  let position = start
  while (position < steps.length) {
    const step = steps[position]
    if (step.kind === 'gate') {
      applyInstruction(state.re, state.im, step.operation, step.wires)
      position++
    } else return position
  }
  return position
}

/** Rebuilds, in place, the state a branch had just after `outcomes`. Returns where it resumes. */
function replay(steps: Step[], state: State, outcomes: number[]): number {
  state.re.fill(0)
  state.im.fill(0)
  state.bits.fill(0)
  state.re[0] = 1
  let position = 0
  for (const outcome of outcomes) {
    position = advance(steps, state, position)
    const step = steps[position] as Collapse
    collapse(state, step, outcome, weigh(state, step.wire))
    position++
  }
  return position
}

/**
 * Follows the circuit once per distinct sequence of outcomes, not once per shot.
 * At each measure or reset the shots are split between the two outcomes. While
 * memory allows, the smaller group recurses on a copy and the larger one carries
 * on in place. When it does not, the smaller group is set aside and later rebuilt
 * from the start in the same buffer, trading time for memory.
 */
function branch(walk: Walk, start: number, state: State, shots: number, outcomes: number[]) {
  const { steps, next } = walk
  const deferred: { resume: number; outcomes: number[]; shots: number }[] = []
  let position = start
  for (;;) {
    position = advance(steps, state, position)
    if (position >= steps.length) break
    const step = steps[position] as Collapse
    const weights = weigh(state, step.wire)
    const p1 = weights.one / weights.all
    let ones = 0
    for (let shot = 0; shot < shots; shot++) if (next() < p1) ones++

    const outcome = ones > shots - ones ? 1 : 0
    const kept = outcome ? ones : shots - ones
    if (kept < shots) {
      const path = [...outcomes, 1 - outcome]
      if (walk.spare > 0) {
        walk.spare--
        const other: State = { re: state.re.slice(), im: state.im.slice(), bits: state.bits.slice() }
        collapse(other, step, 1 - outcome, weights)
        branch(walk, position + 1, other, shots - kept, path)
        walk.spare++
      } else deferred.push({ resume: position + 1, outcomes: path, shots: shots - kept })
      shots = kept
    }
    collapse(state, step, outcome, weights)
    outcomes = [...outcomes, outcome]
    position++
  }
  walk.record(state.bits, shots)

  for (const later of deferred) {
    replay(steps, state, later.outcomes)
    branch(walk, later.resume, state, later.shots, later.outcomes)
  }
}
