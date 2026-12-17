/** A circuit turned into a flat list of steps, which is what the simulator runs. */
import type { QuantumCircuit } from './circuit.ts'
import { checkInstruction } from './check.ts'
import type { Instruction } from './instruction.ts'

export type Step =
  | { kind: 'gate'; operation: Instruction; wires: number[] }
  | { kind: 'measure'; wire: number; clbit: number }
  | { kind: 'reset'; wire: number }

const SKIPPED = new Set(['barrier', 'id'])

export function compile(circuit: QuantumCircuit): Step[] {
  const steps: Step[] = []
  for (const { operation, qubits, clbits } of circuit.data) {
    checkInstruction(operation)
    const wires = qubits.map(q => circuit.find_bit(q).index)
    const { name } = operation
    if (name === 'measure') steps.push({ kind: 'measure', wire: wires[0], clbit: circuit.find_bit(clbits[0]).index })
    else if (name === 'reset') steps.push({ kind: 'reset', wire: wires[0] })
    else if (!SKIPPED.has(name)) steps.push({ kind: 'gate', operation, wires })
  }
  return steps
}

/** Qiskit's key: each register highest bit first, the last register leftmost. */
export function formatKey(circuit: QuantumCircuit, bits: Uint8Array): string {
  return circuit.cregs
    .map(register => register.bits.map(bit => bits[circuit.find_bit(bit).index]).reverse().join(''))
    .reverse()
    .join(' ')
}
