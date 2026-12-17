import type { Lesson } from '../learn.ts'
import { fig } from './fig.ts'

export const measurement: Lesson = {
  id: 'measurement',
  title: 'Measurement and reset',
  summary: 'Measuring gives 0 or 1 at random by the Born rule and collapses the state.',
  blocks: [
    { p: String.raw`A measurement of $|\psi\rangle = \alpha|0\rangle + \beta|1\rangle$ gives 0 with probability $|\alpha|^2$ and 1 with probability $|\beta|^2$. The state then collapses to the outcome you saw:` },
    { math: String.raw`|\psi\rangle \;\longrightarrow\; \begin{cases}|0\rangle & \text{with probability } |\alpha|^2\\ |1\rangle & \text{with probability } |\beta|^2\end{cases}` },
    { p: 'Measuring again straight afterwards gives the same answer. Collapse is not reversible, which is why a measurement is not a gate: it is not a unitary matrix.' },
    fig(1, [['h', [0]], ['measure', [0]]], 'H then a measurement. The figure stops before the measure, because its result is random. Use Run in the editor to see the counts.'),
    { h: 'Many shots' },
    { p: String.raw`One run of a circuit gives one random bit string. To see the probabilities you run it many times, called shots, and count the results. With $N$ shots, an outcome of probability $p$ turns up about $Np$ times, give or take about $\sqrt{Np(1-p)}$. The Results panel does exactly this and also shows the exact probabilities when it can compute them.` },
    { h: 'Reset' },
    { p: String.raw`Reset sets a qubit back to $|0\rangle$ whatever it was, by measuring it and flipping it if the result was 1. It is how you reuse a qubit in the middle of a circuit.` },
    { h: 'Classical wires' },
    { p: String.raw`A measurement turns quantum information into an ordinary bit, so its result needs somewhere to go. In the editor that place is a classical wire, drawn under the qubit wires as a double line and named c0, c1, and so on. A measure sends its result down a double line to the classical wire it is attached to. Each classical wire holds one bit, and the counts have one bit for each classical wire, with c0 the rightmost.` },
    { h: 'Measure last, or not' },
    { p: 'If you do not draw any measurements, Run measures every qubit at the end for you and tells you so. Measuring in the middle is allowed, and later gates act on the collapsed state.' },
  ],
}
