import { describe, expect, test } from 'vitest'
import { QiskitError, QuantumCircuit, Simulator } from '../src/index.ts'

test('one qubit can be measured into several bits, as in Qiskit', () => {
  const qc = new QuantumCircuit(1, 2)
  qc.x(0).measure(0, [0, 1])
  expect(new Simulator().run(qc, { shots: 3 }).result().get_counts()).toEqual({ '11': 3 })
  expect(() => new QuantumCircuit(2, 2).measure([0, 1], [0])).toThrow(QiskitError)
  expect(() => new QuantumCircuit(2, 2).measure(0, [])).toThrow(QiskitError)
})

test.each([[7, 7 - 2 * Math.PI], [-1, 2 * Math.PI - 1], [2 * Math.PI, 0]])(
  'a global phase of %f is kept between 0 and 2 pi', (given, kept) => {
    const qc = new QuantumCircuit(1)
    qc.global_phase = given
    expect(qc.global_phase).toBeCloseTo(kept, 12)
  })

describe('simulator seed', () => {
  const run = (seed_simulator: number) => {
    const qc = new QuantumCircuit(8, 8)
    qc.h([0, 1, 2, 3, 4, 5, 6, 7]).measure([0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 2, 3, 4, 5, 6, 7])
    return new Simulator().run(qc, { shots: 200, seed_simulator }).result().get_counts()
  }
  test.each([NaN, 1.5, -1, 2 ** 60])('refuses %f', seed => expect(() => run(seed)).toThrow(QiskitError))
  test('uses the whole of a large seed', () => expect(run(2 ** 32)).not.toEqual(run(0)))
})
