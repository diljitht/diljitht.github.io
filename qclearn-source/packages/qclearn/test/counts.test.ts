import { describe, expect, test } from 'vitest'
import { Instruction, QuantumCircuit, Simulator } from '../src/index.ts'
import * as library from '../src/index.ts'
import fixtures from './fixtures/counts.json'

type Step = [string, number[], number[], number[]]

describe('counts match Qiskit in distribution', () => {
  test.each(fixtures.circuits.map((f, i) => [i, f] as const))('random circuit %i with measure and reset', (_, f) => {
    const qc = new QuantumCircuit(f.numQubits, f.numQubits)
    for (const [name, params, wires, clbits] of f.ops as unknown as Step[]) {
      if (name === 'measure') qc.measure(wires[0], clbits[0])
      else if (name === 'reset') qc.reset(wires[0])
      else {
        const Gate = (library as unknown as Record<string, new (...p: number[]) => Instruction>)[
          library.STANDARD_GATES.get(name)!.className]
        qc.append(new Gate(...params), wires)
      }
    }
    const ours = new Simulator().run(qc, { shots: fixtures.shots, seed_simulator: 11 }).result().get_counts()
    const theirs = f.counts as unknown as Record<string, number>
    for (const key of new Set([...Object.keys(ours), ...Object.keys(theirs)])) {
      const a = ours[key] ?? 0
      const b = theirs[key] ?? 0
      // Both are random samples, so the difference has twice the variance of one.
      const p = (a + b) / (2 * fixtures.shots)
      expect(Math.abs(a - b), key).toBeLessThanOrEqual(5 * Math.sqrt(2 * fixtures.shots * p * (1 - p)) + 3)
    }
  })
})
