import { describe, expect, test } from 'vitest'
import { QiskitError, QuantumCircuit, Statevector } from '../src/index.ts'
import { build, circuits } from './build.ts'
import { expectVectorClose, type Pair } from './helpers.ts'

function expectProbabilities(actual: Record<string, number>, expected: Record<string, number>) {
  for (const key of new Set([...Object.keys(actual), ...Object.keys(expected)]))
    expect(actual[key] ?? 0).toBeCloseTo(expected[key] ?? 0, 10)
}

describe('Statevector', () => {
  test('matches Qiskit on 300 random circuits', () => {
    expect(circuits).toHaveLength(300)
    for (const fixture of circuits) expectVectorClose(Statevector.from_instruction(build(fixture)).data, fixture.amplitudes as Pair[])
  })

  test('Bell state probabilities', () => {
    const qc = new QuantumCircuit(2)
    qc.h(0).cx(0, 1)
    const state = Statevector.from_instruction(qc)
    expectProbabilities(state.probabilities_dict(), { '00': 0.5, '11': 0.5 })
    expect(state.probabilities()).toHaveLength(4)
    expect(state.num_qubits).toBe(2)
  })

  test('q0 is the rightmost bit', () => {
    const qc = new QuantumCircuit(2)
    qc.x(0)
    expect(Statevector.from_instruction(qc).probabilities_dict()).toEqual({ '01': 1 })
  })

  test('barrier and id change nothing', () => {
    const qc = new QuantumCircuit(1)
    qc.barrier().id(0)
    expect(Statevector.from_instruction(qc).probabilities()).toEqual([1, 0])
  })

  test('refuses measure, reset and more than 8 qubits', () => {
    const measured = new QuantumCircuit(1, 1)
    measured.measure(0, 0)
    const reset = new QuantumCircuit(1)
    reset.reset(0)
    expect(() => Statevector.from_instruction(measured)).toThrow(QiskitError)
    expect(() => Statevector.from_instruction(reset)).toThrow(QiskitError)
    expect(() => Statevector.from_instruction(new QuantumCircuit(9))).toThrow(/8 qubits/)
  })
})
