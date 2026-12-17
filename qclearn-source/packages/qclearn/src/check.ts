/**
 * The one place an instruction is validated. It runs when an instruction is added and again
 * before it is simulated, because a circuit's data can be edited by hand.
 */
import { QiskitError } from './errors.ts'
import { STANDARD_GATES } from './gates.ts'
import type { Instruction } from './instruction.ts'

export function checkInstruction(op: Instruction): void {
  const { name, numQubits, params } = op
  const spec = STANDARD_GATES.get(name)
  if (spec && numQubits !== spec.numQubits) throw new QiskitError(`${name} acts on ${spec.numQubits} qubit(s)`)
  const expected = spec ? spec.params.length : 0
  if (params.length !== expected || !params.every(p => typeof p === 'number' && Number.isFinite(p)))
    throw new QiskitError(`${name} needs ${expected} finite parameter(s)`)
}
