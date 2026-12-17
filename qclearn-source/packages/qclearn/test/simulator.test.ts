import { describe, expect, test } from 'vitest'
import { ClassicalRegister, QiskitError, QuantumCircuit, Simulator } from '../src/index.ts'

const counts = (qc: QuantumCircuit, shots = 1024, seed_simulator = 1) =>
  new Simulator().run(qc, { shots, seed_simulator }).result().get_counts()
const total = (c: Record<string, number>) => Object.values(c).reduce((a, b) => a + b, 0)
/** Within five standard deviations of the expected share. */
const near = (count: number, shots: number, p: number) =>
  expect(Math.abs(count - shots * p)).toBeLessThan(5 * Math.sqrt(shots * p * (1 - p)))

function bell() {
  const qc = new QuantumCircuit(2, 2)
  qc.h(0).cx(0, 1).measure([0, 1], [0, 1])
  return qc
}

describe('Simulator', () => {
  test('Bell counts', () => {
    const result = counts(bell(), 100000)
    expect(Object.keys(result).sort()).toEqual(['00', '11'])
    expect(total(result)).toBe(100000)
    near(result['00'], 100000, 0.5)
  })

  test('registers are space separated, last one leftmost', () => {
    const a = new ClassicalRegister(1, 'a')
    const b = new ClassicalRegister(2, 'b')
    const qc = new QuantumCircuit(1)
    qc.add_register(a)
    qc.add_register(b)
    qc.x(0).measure(0, a[0]).measure(0, b[1])
    expect(counts(qc, 5)).toEqual({ '10 1': 5 })
  })

  test('the seed decides the draws', () => {
    expect(counts(bell(), 1000, 7)).toEqual(counts(bell(), 1000, 7))
    expect(counts(bell(), 1000, 7)).not.toEqual(counts(bell(), 1000, 8))
  })

  test('a measurement in the middle collapses the state', () => {
    const qc = new QuantumCircuit(1, 2)
    qc.h(0).measure(0, 0).h(0).measure(0, 1)
    const result = counts(qc, 40000)
    expect(total(result)).toBe(40000)
    for (const key of ['00', '01', '10', '11']) near(result[key], 40000, 0.25)
  })

  test('a mid-circuit measurement of an entangled qubit fixes its partner', () => {
    const qc = new QuantumCircuit(2, 2)
    qc.h(0).cx(0, 1).measure(0, 0).x(0).measure(1, 1)
    expect(Object.keys(counts(qc)).sort()).toEqual(['00', '11'])
  })

  test('reset returns a qubit to zero', () => {
    const qc = new QuantumCircuit(1, 1)
    qc.x(0).reset(0).measure(0, 0)
    expect(counts(qc, 100)).toEqual({ '0': 100 })
  })

  test('unmeasured bits stay 0 and unmeasured qubits are not reported', () => {
    const qc = new QuantumCircuit(2, 2)
    qc.x(0).x(1).measure(1, 0)
    expect(counts(qc, 3)).toEqual({ '01': 3 })
  })

  test.each([[8, 1000], [4, 8]])('40 mid-circuit rounds on %i qubits, %i shots', (qubits, shots) => {
    const qc = new QuantumCircuit(qubits, 1)
    for (let i = 0; i < 40; i++) qc.h(i % qubits).measure(i % qubits, 0)
    expect(total(counts(qc, shots))).toBe(shots)
  }, 60000)

  test('errors', () => {
    const unmeasured = new QuantumCircuit(1)
    unmeasured.h(0)
    expect(() => counts(unmeasured)).toThrow(QiskitError)
    expect(() => counts(bell(), 0)).toThrow(QiskitError)
    expect(() => counts(bell(), 100001)).toThrow(QiskitError)
    expect(() => counts(new QuantumCircuit(9, 1))).toThrow(/8 qubits/)
  })
})
