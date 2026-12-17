import { describe, expect, test, vi } from 'vitest'
import { Instruction, QiskitError, QuantumCircuit, Simulator, maxStates } from '../src/index.ts'

describe('memory during mid-circuit measurement', () => {
  test('the number of live states is capped by bytes', () => {
    expect(maxStates(24)).toBe(2)
    expect(maxStates(20)).toBeGreaterThanOrEqual(18)
    expect(maxStates(4, 0)).toBe(1)
  })

  test('with room for one state nothing is copied and the counts are still right', () => {
    const qc = new QuantumCircuit(3, 3)
    qc.h(0).cx(0, 1).measure(0, 0).h(0).h(2).measure(2, 2).reset(2).measure(0, 1)
    const slice = vi.spyOn(Float64Array.prototype, 'slice')
    const counts = new Simulator().run(qc, { shots: 40000, seed_simulator: 3, max_memory_mb: 0 }).result().get_counts()
    expect(slice).not.toHaveBeenCalled()
    slice.mockRestore()
    // Bits 0, 1 and 2 are three independent fair coins here.
    expect(Object.keys(counts).sort()).toEqual(['000', '001', '010', '011', '100', '101', '110', '111'])
    for (const n of Object.values(counts)) expect(Math.abs(n - 5000)).toBeLessThan(5 * Math.sqrt(40000 * 0.125 * 0.875))
  })

  test('replayed branches keep the collapse of entangled qubits', () => {
    const qc = new QuantumCircuit(2, 2)
    qc.h(0).cx(0, 1).measure(0, 0).x(0).measure(1, 1)
    const counts = new Simulator().run(qc, { shots: 500, seed_simulator: 1, max_memory_mb: 0 }).result().get_counts()
    expect(Object.keys(counts).sort()).toEqual(['00', '11'])
  })
})

describe('instructions are checked wherever they are used', () => {
  const one = () => new QuantumCircuit(1)

  test.each([
    ['rotation without an angle', () => one().append(new Instruction('rx', 1), [0])],
    ['text as an angle', () => one().append(new Instruction('rx', 1, 0, ['0); import os #' as any]), [0])],
    ['wrong wire count', () => new QuantumCircuit(2).append(new Instruction('h', 2), [0, 1])],
  ])('%s is refused', (_, bad) => expect(bad).toThrow(QiskitError))

  test('an instruction changed after it was added is refused by simulation', () => {
    const qc = one()
    qc.rx(1, 0)
    ;(qc.data[0].operation.params as any[])[0] = '1); import os #'
    const measured = qc.copy()
    measured.measure_all()
    expect(() => new Simulator().run(measured)).toThrow(QiskitError)
  })
})
