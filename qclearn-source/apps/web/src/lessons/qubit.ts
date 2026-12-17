import type { Lesson } from '../learn.ts'
import { fig } from './fig.ts'

export const qubit: Lesson = {
  id: 'qubit',
  title: 'A qubit and Dirac notation',
  summary: 'The state of one qubit is a unit vector in a two-dimensional complex space.',
  blocks: [
    { p: String.raw`A classical bit is 0 or 1. The state of a qubit is a vector in $\mathbb{C}^2$. Its two basis vectors are written with Dirac notation (a ket):` },
    { math: String.raw`|0\rangle = \begin{pmatrix}1\\0\end{pmatrix}, \qquad |1\rangle = \begin{pmatrix}0\\1\end{pmatrix}` },
    { p: String.raw`Any state is a combination of the two, with complex numbers $\alpha$ and $\beta$ called amplitudes:` },
    { math: String.raw`|\psi\rangle = \alpha|0\rangle + \beta|1\rangle, \qquad |\alpha|^2 + |\beta|^2 = 1` },
    { p: String.raw`The second equation says the vector has length 1. Every state a circuit can reach has length 1, and the simulator keeps it that way. The bra $\langle\psi|$ is the conjugate transpose of the ket, so $\langle\psi|\psi\rangle = 1$.` },
    { h: 'Global phase does not matter' },
    { p: String.raw`Multiplying the whole state by $e^{i\gamma}$ changes nothing you can ever observe, so $|\psi\rangle$ and $e^{i\gamma}|\psi\rangle$ are the same physical state. What matters is the relative phase between $\alpha$ and $\beta$, which the next lesson uses.` },
    { h: 'Every circuit starts in |0⟩' },
    { p: String.raw`In the editor every qubit starts as $|0\rangle$. A gate moves the state to a new unit vector. Step through this one: the X gate swaps the two amplitudes, so $|0\rangle$ becomes $|1\rangle$.` },
    fig(1, [['x', [0]]], 'The X gate turns |0⟩ into |1⟩. The Q-sphere shows the one basis state that has all the weight.'),
  ],
}
