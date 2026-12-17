import type { Lesson } from '../learn.ts'
import { fig } from './fig.ts'

export const superposition: Lesson = {
  id: 'superposition',
  title: 'Superposition, probability and phase',
  summary: 'Amplitudes give probabilities by the Born rule. Phase is the angle of an amplitude.',
  blocks: [
    { p: String.raw`A state like $\alpha|0\rangle + \beta|1\rangle$ with both amplitudes non-zero is a superposition. When you measure it, you do not get a mix: you get 0 or 1, with probabilities given by the Born rule.` },
    { math: String.raw`P(0) = |\alpha|^2, \qquad P(1) = |\beta|^2` },
    { p: String.raw`The Hadamard gate makes the most even superposition, written $|+\rangle$:` },
    { math: String.raw`H|0\rangle = \frac{|0\rangle + |1\rangle}{\sqrt{2}} = |+\rangle` },
    fig(1, [['h', [0]]], 'After H, the two amplitudes are both 0.707 and each outcome has probability 0.5.'),
    { h: 'Phase' },
    { p: String.raw`Amplitudes are complex, so each has a size $r$ and an angle $\varphi$: $\alpha = r\,e^{i\varphi}$. The size sets the probability. The angle, the phase, does not change the probability of this measurement, but it changes what later gates do. On the Q-sphere the phase of each basis state is shown as a colour.` },
    { p: String.raw`The S gate adds a quarter turn to the phase of $|1\rangle$ and the T gate adds an eighth of a turn. Step through H then S: the probabilities stay 0.5 each, while the phase of $|1\rangle$ becomes $e^{i\pi/2}$.` },
    fig(1, [['h', [0]], ['s', [0]]], 'H then S. The probabilities do not change, but the amplitude of |1⟩ is now rotated by 90°, so its dot on the Q-sphere changes colour.'),
    { p: String.raw`Because probabilities hide phase, you can only learn about phase by making it interfere, which is the subject of lesson 7.` },
  ],
}
