import type { Lesson } from '../learn.ts'
import { fig } from './fig.ts'

export const interference: Lesson = {
  id: 'interference',
  title: 'Interference and phase kickback',
  summary: 'Amplitudes add like waves. Algorithms arrange the phases so wrong answers cancel.',
  blocks: [
    { p: String.raw`Probabilities come from squared amplitudes, but gates add amplitudes before squaring. When two paths lead to the same outcome their amplitudes can add or cancel. This is interference, and it is the engine of every quantum algorithm.` },
    { p: String.raw`Apply H twice to $|0\rangle$. Since $H^2=I$ you return to $|0\rangle$. The two paths to $|1\rangle$ have amplitudes $+\tfrac12$ and $-\tfrac12$ and cancel; the two paths to $|0\rangle$ both have $+\tfrac12$ and add up to 1.` },
    fig(1, [['h', [0]], ['h', [0]]], 'H then H. After the first H the state is |+⟩; after the second the paths to |1⟩ cancel and |0⟩ is certain again.'),
    { p: String.raw`Now put a Z between them. It flips the sign of the $|1\rangle$ path, so the paths to $|0\rangle$ now cancel instead.` },
    fig(1, [['h', [0]], ['z', [0]], ['h', [0]]], 'H, Z, H. The phase flip changes which outcome the interference favours.'),
    { h: 'Phase kickback' },
    { p: String.raw`A controlled gate seems to act only on its target, but a target in an eigenstate pushes its phase back onto the control. X has eigenstate $|-\rangle=(|0\rangle-|1\rangle)/\sqrt2$ with eigenvalue $-1$, so CX with target $|-\rangle$ gives:` },
    { math: String.raw`\mathrm{CX}\,\big(|c\rangle\otimes|-\rangle\big) = (-1)^{c}\,|c\rangle\otimes|-\rangle` },
    { p: String.raw`The target is unchanged, and the control gets a sign $(-1)^c$. With the control in $|+\rangle$ that sign turns it into $|-\rangle$, and a final H makes the result visible as a 1. Grover's and Shor's algorithms both rely on this.` },
    fig(2, [['x', [1]], ['h', [1]], ['h', [0]], ['cx', [0, 1]], ['h', [0]]], 'Target q1 is prepared in |−⟩, control q0 in |+⟩. After CX and H the control reads 1: the phase was kicked back from the target.'),
  ],
}
