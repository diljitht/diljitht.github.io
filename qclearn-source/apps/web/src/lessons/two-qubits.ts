import type { Lesson } from '../learn.ts'
import { fig } from './fig.ts'

export const twoQubits: Lesson = {
  id: 'two-qubits',
  title: 'Two qubits and controlled gates',
  summary: 'Two qubits live in a four-dimensional space built with the tensor product.',
  blocks: [
    { p: String.raw`Two qubits together are described by the tensor product of their spaces, which has four basis states:` },
    { math: String.raw`|a\rangle\otimes|b\rangle = |ab\rangle, \qquad |00\rangle,\ |01\rangle,\ |10\rangle,\ |11\rangle` },
    { p: String.raw`A general state has four amplitudes, $\psi = c_{00}|00\rangle + c_{01}|01\rangle + c_{10}|10\rangle + c_{11}|11\rangle$, with $\sum|c_{ab}|^2 = 1$. With $n$ qubits there are $2^n$ amplitudes, which is why the editor stops at 8 qubits.` },
    { h: 'Reading the bit strings' },
    { p: String.raw`QCLearn follows Qiskit: the qubit on the top wire, q0, is the rightmost bit. So $|01\rangle$ means q0 is 1 and q1 is 0. This is also how the counts in the Results panel are written.` },
    { p: String.raw`In formulas below that list qubits with commas, such as $|c,t\rangle$, the order is the order of the roles (control, then target) and not the wire order. A gate on one qubit becomes a $4\times4$ matrix on two: a gate $U$ on q0 is $I\otimes U$, which means it acts the same way on every value of q1.` },
    { h: 'Controlled gates' },
    { p: String.raw`The CX (controlled-NOT) gate flips the target qubit when the control qubit is 1. On basis states it does $|c,t\rangle \to |c,\ t\oplus c\rangle$. The control is drawn as a dot and the target as a plus sign. CZ flips the sign of $|11\rangle$ and is symmetric between the two qubits; SWAP exchanges the two qubits.` },
    { math: String.raw`\mathrm{CX}\,|c,t\rangle = |c,\ t\oplus c\rangle,\qquad \mathrm{CZ}\,|ab\rangle = (-1)^{ab}|ab\rangle,\qquad \mathrm{SWAP}\,|ab\rangle=|ba\rangle` },
    { p: 'Step through this circuit. X sets the control to 1, then CX flips the target, giving |11⟩.' },
    fig(2, [['x', [0]], ['cx', [0, 1]]], 'X on q0 then CX with q0 as control and q1 as target gives |11⟩.'),
    fig(2, [['x', [0]], ['swap', [0, 1]]], 'SWAP moves the 1 from q0 to q1, so |01⟩ becomes |10⟩.'),
    { p: String.raw`Gates on two or more qubits (CX, CZ, SWAP and, later, Toffoli) are the only place where one qubit can change because of another. Every gate on a single qubit acts on that qubit alone.` },
  ],
}
