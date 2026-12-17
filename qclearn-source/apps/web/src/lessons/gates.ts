import type { Lesson } from '../learn.ts'
import { fig } from './fig.ts'

export const gates: Lesson = {
  id: 'gates',
  title: 'Gates are unitary matrices',
  summary: 'A gate is a unitary matrix. A circuit is their product, with the first gate applied first.',
  blocks: [
    { p: String.raw`A one-qubit gate is a $2\times 2$ matrix $U$ that maps a state to a new state, $|\psi'\rangle = U|\psi\rangle$. To keep the length equal to 1 the matrix must be unitary:` },
    { math: String.raw`U^\dagger U = I` },
    { p: 'Unitary also means every gate can be undone by its conjugate transpose, so quantum gates are reversible. Here are the fixed gates in the editor:' },
    { math: String.raw`X=\begin{pmatrix}0&1\\1&0\end{pmatrix},\quad Y=\begin{pmatrix}0&-i\\i&0\end{pmatrix},\quad Z=\begin{pmatrix}1&0\\0&-1\end{pmatrix}` },
    { math: String.raw`H=\frac{1}{\sqrt2}\begin{pmatrix}1&1\\1&-1\end{pmatrix},\quad S=\begin{pmatrix}1&0\\0&i\end{pmatrix},\quad T=\begin{pmatrix}1&0\\0&e^{i\pi/4}\end{pmatrix}` },
    { p: String.raw`X flips $|0\rangle$ and $|1\rangle$ (a NOT). Z leaves $|0\rangle$ alone and flips the sign of $|1\rangle$. Y does both. S and T add phase to $|1\rangle$; $S^2=Z$ and $T^2=S$.` },
    { h: 'Rotations' },
    { p: String.raw`The rotation gates turn the state by any angle $\theta$ about one axis of the Bloch sphere. In the editor you type the angle in multiples of $\pi$:` },
    { math: String.raw`R_X(\theta)=\begin{pmatrix}\cos\frac\theta2&-i\sin\frac\theta2\\-i\sin\frac\theta2&\cos\frac\theta2\end{pmatrix},\qquad R_Z(\theta)=\begin{pmatrix}e^{-i\theta/2}&0\\0&e^{i\theta/2}\end{pmatrix}` },
    { p: String.raw`$R_Y$ is the same idea about the Y axis. $R_X(\pi)$ equals X up to a global phase, so it also sends $|0\rangle$ to $|1\rangle$.` },
    { h: 'Circuits are products' },
    { p: String.raw`Gates drawn left to right are applied in that order, so as matrices the first gate is on the right:` },
    { math: String.raw`U_{\text{circuit}} = U_3\,U_2\,U_1` },
    { p: String.raw`Order matters, because matrices do not commute in general. A useful identity: conjugating Z by Hadamards gives X.` },
    { math: String.raw`H Z H = X` },
    fig(1, [['h', [0]], ['z', [0]], ['h', [0]]], 'H, Z, H turns |0⟩ into |1⟩, exactly what X does.'),
    fig(1, [['rx', [0], Math.PI / 2]], 'RX(π/2) takes |0⟩ to an even superposition with a phase of −i on |1⟩. Try other angles in the editor.'),
  ],
}
