import { Instruction, QuantumCircuit, STANDARD_GATES } from '../src/index.ts'
import * as library from '../src/index.ts'
import fixtures from './fixtures/circuits.json'

export type Fixture = (typeof fixtures.circuits)[number]
export const circuits: Fixture[] = fixtures.circuits

export function build(fixture: Fixture): QuantumCircuit {
  const qc = new QuantumCircuit(fixture.numQubits)
  for (const [name, params, wires] of fixture.ops as [string, number[], number[]][]) {
    const Gate = (library as unknown as Record<string, new (...p: number[]) => Instruction>)[STANDARD_GATES.get(name)!.className]
    qc.append(new Gate(...params), wires)
  }
  qc.global_phase = fixture.globalPhase
  return qc
}
