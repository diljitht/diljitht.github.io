import { MAX_ITEMS, emptyDoc, place, addWire, arity, nextClbit, type Doc, type Placement } from './document.ts'

type Step = [name: string, wire: number, column: number]

/** Fixed ids, so the same example is always the same circuit. */
function build(qubits: number, steps: Step[]): Doc {
  let doc = emptyDoc()
  while (doc.qubits < qubits) doc = addWire(doc)
  for (const [name, wire, column] of steps) doc = place(doc, name, wire, column)
  return { ...doc, qubits, items: doc.items.map((item, i) => ({ ...item, id: `e${i}` })) }
}

/** A gate on wires, with an angle for rotations. A measure may name the classical wire it writes to; by default each takes the next free one. */
export type Op = [name: string, wires: number[], angle?: number, clbit?: number]

/**
 * Builds a circuit from gates in order. Each gate goes in the first column after every earlier gate
 * that overlaps the wires it spans, so the circuit reads left to right like the algorithm.
 */
export function sequence(qubits: number, ops: Op[]): Doc {
  const items: Placement[] = []
  let clbits = 0
  for (const [name, wires, angle, target] of ops) {
    if (wires.length !== arity(name, qubits)) throw new Error(`${name} needs ${arity(name, qubits)} wire(s)`)
    const [low, high] = [Math.min(...wires), Math.max(...wires)]
    const column = items.reduce((next, i) => (Math.min(...i.wires) <= high && Math.max(...i.wires) >= low ? Math.max(next, i.column + 1) : next), 0)
    if (items.length >= MAX_ITEMS) throw new Error('too many gates')
    const item: Placement = { id: `e${items.length}`, column, name, wires, params: angle === undefined ? [] : [angle] }
    if (name === 'measure') {
      const next = nextClbit({ clbits, items })
      item.clbit = target ?? next.clbit
      clbits = Math.max(clbits, next.clbits, item.clbit + 1)
    }
    items.push(item)
  }
  return { qubits, clbits, items }
}

const H = (q: number): Op => ['h', [q]]
const X = (q: number): Op => ['x', [q]]
const CX = (c: number, t: number): Op => ['cx', [c, t]]
const CZ = (a: number, b: number): Op => ['cz', [a, b]]
const SWAP = (a: number, b: number): Op => ['swap', [a, b]]
const M = (q: number): Op => ['measure', [q]]
/** Swaps a and b when c is 1. */
const cswap = (c: number, a: number, b: number): Op[] => [CX(b, a), ['ccx', [c, a, b]], CX(b, a)]
/** Phase of e^(i·angle) on |11⟩ of two wires (an RZ/CX build; it differs from a controlled phase only by a global phase). */
const cphase = (angle: number, c: number, t: number): Op[] => [['rz', [c], angle / 2], CX(c, t), ['rz', [t], -angle / 2], CX(c, t), ['rz', [t], angle / 2]]
/** Flips the sign of the one state where all three wires are 1. */
const ccz = (a: number, b: number, c: number): Op[] => [H(c), ['ccx', [a, b, c]], H(c)]

/** Grover's search on three wires for 101 (wire 0 and wire 2 are 1): two rounds of oracle and diffusion. */
function grover3(): Op[] {
  const all = [0, 1, 2]
  const round: Op[] = [
    X(1), ...ccz(0, 1, 2), X(1), // the oracle flips the sign of 101
    ...all.map(H), ...all.map(X), ...ccz(0, 1, 2), ...all.map(X), ...all.map(H), // diffusion: reflect about the average
  ]
  return [...all.map(H), ...round, ...round, ...all.map(M)]
}

/** The inverse quantum Fourier transform on wires 0, 1 and 2. */
function inverseQft3(): Op[] {
  const ops: Op[] = [SWAP(0, 2)]
  for (let j = 0; j < 3; j++) {
    for (let k = 0; k < j; k++) ops.push(...cphase(-Math.PI / 2 ** (j - k), k, j))
    ops.push(H(j))
  }
  return ops
}

/** Shor's algorithm for 15 with a = 2: counting wires 0 to 2, the number being multiplied on wires 3 to 6 (starting at 1). */
function shor15(): Op[] {
  return [
    X(3), H(0), H(1), H(2),
    ...cswap(0, 5, 6), ...cswap(0, 4, 5), ...cswap(0, 3, 4), // wire 0 multiplies by 2 (mod 15)
    ...cswap(1, 3, 5), ...cswap(1, 4, 6), // wire 1 multiplies by 4; wire 2 would multiply by 16, which is 1, so it does nothing
    ...inverseQft3(),
    M(0), M(1), M(2),
  ]
}

export const EXAMPLES: { id: string; name: string; about: string; doc: Doc }[] = [
  {
    id: 'superposition',
    name: 'Superposition',
    about: 'A Hadamard gives each qubit an equal chance of 0 and 1.',
    doc: build(2, [['h', 0, 0], ['h', 1, 0]]),
  },
  {
    id: 'entangled-pair',
    name: 'Entangled pair',
    about: 'The two qubits always agree: you only ever see 00 or 11.',
    doc: build(2, [['h', 0, 0], ['cx', 0, 1]]),
  },
  {
    id: 'ghz',
    name: 'Three-way entanglement (GHZ)',
    about: 'All three qubits agree: only 000 or 111 appear.',
    doc: build(3, [['h', 0, 0], ['cx', 0, 1], ['cx', 1, 2]]),
  },
  {
    id: 'interference',
    name: 'Interference',
    about: 'Two Hadamards in a row cancel out, so the qubit is always 0 again.',
    doc: build(1, [['h', 0, 0], ['h', 0, 1]]),
  },
  {
    id: 'teleportation',
    name: 'Quantum teleportation',
    about: 'Qubit 0 holds a state with a phase. A shared entangled pair and two controlled corrections move that state to qubit 2. Undoing the preparation on qubit 2 always gives 0.',
    doc: sequence(3, [
      H(0), ['t', [0]], // the state to send
      H(1), CX(1, 2), // an entangled pair shared by wires 1 and 2
      CX(0, 1), H(0), // Alice's side
      CX(1, 2), CZ(0, 2), // the corrections, as controlled gates
      ['rz', [2], -Math.PI / 4], H(2), M(2), // undo the preparation on wire 2: it must read 0
    ]),
  },
  {
    id: 'grover-2',
    name: "Grover's search (2 qubits)",
    about: 'Searches four possibilities for 11. One round of oracle and diffusion makes 11 certain.',
    doc: sequence(2, [H(0), H(1), CZ(0, 1), H(0), H(1), X(0), X(1), CZ(0, 1), X(0), X(1), H(0), H(1), M(0), M(1)]),
  },
  {
    id: 'grover-3',
    name: "Grover's search (3 qubits)",
    about: 'Searches eight possibilities for 101. Two rounds raise its chance from 12.5% to about 94.5%.',
    doc: sequence(3, grover3()),
  },
  {
    id: 'shor-15',
    name: "Shor's algorithm: factoring 15",
    about: 'The counting qubits read 0, 2, 4 or 6, which reveals that 2 repeats every 4 steps modulo 15, and so that 15 = 3 × 5.',
    doc: sequence(7, shor15()),
  },
]
