import type { Lesson } from '../learn.ts'
import { fig } from './fig.ts'

export const threeQubits: Lesson = {
  id: 'three-qubits',
  title: 'Three qubits: Toffoli and reading results',
  summary: 'The Toffoli gate is a reversible AND. Learn to read the counts for several qubits.',
  blocks: [
    { p: String.raw`The Toffoli gate (CCX) has two controls and one target. It flips the target only when both controls are 1, so on basis states it computes $|a,b,t\rangle\to|a,b,t\oplus ab\rangle$. With the target starting at 0 it computes the AND of $a$ and $b$ and, unlike a classical AND gate, it keeps the inputs, so it is reversible.` },
    { math: String.raw`\mathrm{CCX}\,|a,b,t\rangle = |a,\ b,\ t\oplus (a\wedge b)\rangle` },
    fig(3, [['x', [0]], ['x', [1]], ['ccx', [0, 1, 2]]], 'Both controls are set to 1, so the target flips and the state is |111⟩.'),
    { p: 'Toffoli alone is enough to build any classical computation as a reversible circuit, including the arithmetic used by Shor\'s algorithm. Quantum behaviour comes from adding gates such as H that make superpositions.' },
    { h: 'Reading the Results panel' },
    { p: String.raw`For three qubits, an outcome like 101 means q2 = 1, q1 = 0, q0 = 1. The bar for each outcome shows how often it happened in the shots, and the exact probability when it is known. Check the eight probabilities add up to 1: that is the length of the state vector squared.` },
    fig(3, [['h', [0]], ['h', [1]], ['h', [2]]], 'Three Hadamards give all eight outcomes equal probability 1/8 = 0.125. Run this in the editor and compare the counts.'),
  ],
}
