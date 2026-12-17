import { describe, expect, test } from 'vitest'
import { QiskitError, RXGate, STANDARD_GATES } from '../src/index.ts'
import * as library from '../src/index.ts'
import fixtures from './fixtures/gates.json'
import { expectMatrixClose, type Pair } from './helpers.ts'

const unitary = fixtures.gates.filter(g => g.cases.length > 0)

describe('standard gates', () => {
  test('table lists exactly the unitary gates Qiskit has', () => {
    expect([...STANDARD_GATES.keys()].sort()).toEqual(unitary.map(g => g.name).sort())
  })

  test.each(unitary)('$name matches Qiskit', g => {
    const spec = STANDARD_GATES.get(g.name)!
    expect([spec.className, spec.numQubits, spec.params.length]).toEqual([g.className, g.numQubits, g.numParams])
    for (const c of g.cases) expectMatrixClose(spec.matrix(c.params), c.matrix as Pair[][])
  })

  test('every gate has a class under its Qiskit name', () => {
    for (const spec of STANDARD_GATES.values()) expect(library).toHaveProperty(spec.className)
    const gate = new RXGate(0.5)
    expect([gate.name, gate.numQubits, gate.params]).toEqual(['rx', 1, [0.5]])
  })

  test('a gate rejects a missing or non-finite angle', () => {
    expect(() => new RXGate()).toThrow(QiskitError)
    expect(() => new RXGate(NaN)).toThrow(QiskitError)
  })
})
