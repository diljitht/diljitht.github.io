import { sequence, type Op } from '../examples.ts'
import type { Block } from '../learn.ts'

/** A figure block built from gates in order. */
export const fig = (qubits: number, ops: Op[], caption: string): Block => ({ figure: { doc: sequence(qubits, ops), caption } })
