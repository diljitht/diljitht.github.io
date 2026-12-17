import type { Lesson } from '../learn.ts'
import { fig } from './fig.ts'

export const entanglement: Lesson = {
  id: 'entanglement',
  title: 'Entanglement: Bell and GHZ states',
  summary: 'An entangled state cannot be written as one state for each qubit.',
  blocks: [
    { p: String.raw`If two qubits are independent, their joint state is a product $|\psi\rangle\otimes|\phi\rangle$. Expanding it, the four amplitudes satisfy $c_{00}c_{11} = c_{01}c_{10}$. A state that breaks this rule is entangled: it cannot be split into one state per qubit.` },
    { p: String.raw`The standard recipe is a Hadamard followed by a CX. H puts q0 in superposition, then CX copies the choice onto q1 without choosing it. Remember that q0 is the right-hand factor, so H on q0 is $I\otimes H$:` },
    { math: String.raw`\mathrm{CX}\,(I\otimes H)\,|00\rangle = \frac{|00\rangle + |11\rangle}{\sqrt{2}}` },
    fig(2, [['h', [0]], ['cx', [0, 1]]], 'The Bell state. Only |00⟩ and |11⟩ have any weight, so the two bits always agree.'),
    { p: String.raw`Here $c_{00}c_{11} = \tfrac12 \neq 0 = c_{01}c_{10}$, so it is entangled. Measuring q0 gives 0 or 1 at random, and then q1 is certain to match. Neither qubit alone has a state of its own.` },
    { h: 'Three qubits: GHZ' },
    { p: String.raw`Adding another CX extends the pattern to the GHZ state, an equal superposition of all zeros and all ones:` },
    { math: String.raw`\frac{|000\rangle + |111\rangle}{\sqrt{2}}` },
    fig(3, [['h', [0]], ['cx', [0, 1]], ['cx', [1, 2]]], 'The GHZ state on three qubits.'),
    { p: 'You can open either figure in the editor, press Run and see that only the all-equal results appear.' },
  ],
}
