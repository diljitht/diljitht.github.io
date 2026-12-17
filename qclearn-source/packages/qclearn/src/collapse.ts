import { XGate } from './gates.ts'
import { applyInstruction } from './kernels.ts'
import type { Step } from './program.ts'

export type State = { re: Float64Array; im: Float64Array; bits: Uint8Array }
export type Collapse = Extract<Step, { kind: 'measure' | 'reset' }>

/** Total probability, and the part in which the wire is 1. */
export function weigh(state: State, wire: number): { all: number; one: number } {
  const mask = 1 << wire
  let one = 0
  let all = 0
  for (let i = 0; i < state.re.length; i++) {
    const p = state.re[i] * state.re[i] + state.im[i] * state.im[i]
    all += p
    if (i & mask) one += p
  }
  return { all, one }
}

/** Applies one outcome of a measure or reset to the state. */
export function collapse(state: State, step: Collapse, outcome: number, { all, one }: { all: number; one: number }) {
  const mask = 1 << step.wire
  const scale = 1 / Math.sqrt(outcome ? one : all - one)
  for (let i = 0; i < state.re.length; i++) {
    const keep = ((i & mask) !== 0) === (outcome === 1)
    state.re[i] = keep ? state.re[i] * scale : 0
    state.im[i] = keep ? state.im[i] * scale : 0
  }
  if (step.kind === 'measure') state.bits[step.clbit] = outcome
  else if (outcome) applyInstruction(state.re, state.im, new XGate(), [step.wire])
}
