/** Anything that can sit in a circuit: a gate, a measure, a reset or a barrier. */
export class Instruction {
  readonly name: string
  readonly numQubits: number
  readonly numClbits: number
  readonly params: number[]

  constructor(name: string, numQubits: number, numClbits = 0, params: number[] = []) {
    this.name = name
    this.numQubits = numQubits
    this.numClbits = numClbits
    this.params = params
  }
}
