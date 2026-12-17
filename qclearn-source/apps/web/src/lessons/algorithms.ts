import { EXAMPLES } from '../examples.ts'
import type { Block, Lesson } from '../learn.ts'

const example = (id: string) => EXAMPLES.find(e => e.id === id)!.doc
const show = (id: string, caption: string): Block => ({ figure: { doc: example(id), caption } })

export const algorithms: Lesson = {
  id: 'algorithms',
  title: 'Teleportation, Grover and Shor',
  summary: 'Three famous circuits built from the pieces in lessons 1 to 8.',
  blocks: [
    { p: 'Each circuit below is one of the Examples. Step through it, then open it in the editor and change it.' },
    { h: 'Quantum teleportation' },
    { p: String.raw`Teleportation moves an unknown state $|\psi\rangle$ from q0 to q2 using a shared Bell pair (q1, q2) and two classical bits. Measuring q0 and q1 would give two random bits, and q2 would then be $|\psi\rangle$ after an X and/or Z fix-up depending on those bits. Here the fix-ups are done as controlled gates (CX from q1, CZ from q0), so no classical wires are needed and the measurement can come last.` },
    { math: String.raw`|\psi\rangle_{q_0}\otimes\frac{|00\rangle+|11\rangle}{\sqrt2}_{q_1q_2}\ \longrightarrow\ \frac12\sum_{a,b}|ab\rangle\otimes X^{b}Z^{a}|\psi\rangle \ \longrightarrow\ \text{the state } |\psi\rangle \text{ on } q_2` },
    { p: 'To prove it worked, the circuit undoes the preparation of q2 and measures it. Teleportation succeeded exactly when that result is always 0.' },
    show('teleportation', 'Teleporting the state H then T from q0 to q2. The gates after the corrections undo the preparation, so q2 reads 0 when the teleport worked.'),
    { h: "Grover's search" },
    { p: String.raw`Searching $N$ items by trying them takes about $N$ steps. Grover's algorithm takes about $\tfrac{\pi}{4}\sqrt N$. Start with an equal superposition. Each round has two steps: the oracle flips the sign of the amplitude of the item you want, and the diffusion step reflects every amplitude about their average ($2|s\rangle\langle s| - I$), which makes the marked amplitude larger. After $k$ rounds the chance of the marked item is:` },
    { math: String.raw`P_k = \sin^2\big((2k+1)\theta\big),\qquad \sin\theta = \frac{1}{\sqrt N}` },
    { p: String.raw`For $N=4$, $\theta=30^\circ$ and one round gives $\sin^2 90^\circ = 1$. For $N=8$, two rounds give $\sin^2(5\theta)\approx 0.945$.` },
    show('grover-2', "Grover's search on 2 qubits: one round makes 11 certain."),
    show('grover-3', 'Three qubits, marked item 101, two rounds. The circuit stops before the measurements; Run it in the editor to see 101 about 94.5% of the time.'),
    { h: "Shor's algorithm" },
    { p: String.raw`Shor's algorithm factors a number $M$ by finding the period $r$ of $f(x)=a^x \bmod M$. A counting register in superposition controls repeated multiplication by $a$ (modulo $M$), then an inverse quantum Fourier transform turns the periodic pattern into peaks at multiples of $2^n/r$.` },
    { p: String.raw`Here $M=15$ and $a=2$: the powers of 2 modulo 15 go $1, 2, 4, 8, 1, \dots$ so the period is $r=4$. With three counting qubits the peaks are at $0,\,2,\,4,\,6$ (each 25%). A reading of 2 or 6 gives $r=4$ from the fraction $2/8 = 1/4$, and then the factors are:` },
    { math: String.raw`\gcd\big(2^{r/2}\pm 1,\ 15\big) = \gcd(3,15),\ \gcd(5,15) = 3,\ 5` },
    show('shor-15', "Shor's circuit for 15 on 7 qubits: 3 counting qubits (q0 to q2) and 4 qubits holding the number being multiplied. It stops before the measurements; Run it to see the counts."),
  ],
}
