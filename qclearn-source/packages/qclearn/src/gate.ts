import { Instruction } from './instruction.ts'

/** A unitary instruction, as in Qiskit. */
export class Gate extends Instruction {
  constructor(name: string, numQubits: number, params: number[] = []) {
    super(name, numQubits, 0, params)
  }
}
