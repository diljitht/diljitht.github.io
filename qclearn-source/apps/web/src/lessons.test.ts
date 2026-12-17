import { describe, expect, test } from 'vitest'
import { EXAMPLES } from './examples.ts'
import { parse, serialize } from './files.ts'
import { MAX_QUBITS } from './document.ts'
import { LESSONS } from './lessons/index.ts'
import { stateAt } from './state.ts'
import type { Block } from './learn.ts'

const figures = LESSONS.flatMap(l => l.blocks.filter((b): b is Extract<Block, { figure: unknown }> => 'figure' in b).map(b => ({ lesson: l.id, ...b.figure })))
const texts = (b: Block): string[] => ('p' in b ? [b.p] : 'h' in b ? [b.h] : 'list' in b ? b.list : [])
const maths = (b: Block): string[] => ('math' in b ? [b.math] : [])

describe('lessons', () => {
  test('there are nine, with unique ids that cannot clash with example pages', () => {
    expect(LESSONS).toHaveLength(9)
    expect(new Set(LESSONS.map(l => l.id)).size).toBe(9)
    for (const l of LESSONS) {
      expect(l.id).toMatch(/^[a-z0-9-]+$/)
      expect(l.id.startsWith('ex-')).toBe(false)
      expect(l.title.length).toBeGreaterThan(3)
      expect(l.summary.length).toBeGreaterThan(10)
    }
  })

  test('every lesson after the first has a live figure', () => {
    for (const l of LESSONS.slice(1)) expect(l.blocks.some(b => 'figure' in b), l.id).toBe(true)
  })

  test('every figure is a valid circuit that fits the site and has a caption', () => {
    expect(figures.length).toBeGreaterThanOrEqual(12)
    for (const f of figures) {
      expect(f.doc.qubits, f.lesson).toBeLessThanOrEqual(MAX_QUBITS)
      expect(parse(serialize(f.doc)), f.lesson).toEqual(f.doc)
      expect(f.caption.length, f.lesson).toBeGreaterThan(10)
    }
  })

  test('maths is well formed: even dollar signs in prose, balanced braces everywhere', () => {
    for (const l of LESSONS) {
      for (const b of l.blocks) {
        for (const t of texts(b)) {
          expect((t.replace(/\\\$/g, '').match(/\$/g) ?? []).length % 2, `${l.id}: ${t}`).toBe(0)
          expect(t, l.id).not.toMatch(/<[a-z/][^>]*>/i)
        }
        const latex = [...maths(b), ...texts(b).flatMap(t => [...t.matchAll(/\$([^$]+)\$/g)].map(m => m[1]))]
        for (const m of latex) {
          let depth = 0
          for (const ch of m.replace(/\\[{}]/g, '')) {
            depth += ch === '{' ? 1 : ch === '}' ? -1 : 0
            expect(depth, `${l.id}: ${m}`).toBeGreaterThanOrEqual(0)
          }
          expect(depth, `${l.id}: ${m}`).toBe(0)
        }
      }
    }
  })

  test('the claims the lessons make hold in the simulator', () => {
    const final = (lesson: string, index = 0) => {
      const f = figures.filter(x => x.lesson === lesson)[index]
      const end = Math.max(0, ...f.doc.items.filter(i => i.name !== 'measure').map(i => i.column + 1))
      return stateAt(f.doc, end).state!.map(z => [Number(z.re.toFixed(6)), Number(z.im.toFixed(6))])
    }
    const prob = (s: number[][]) => s.map(([re, im]) => re * re + im * im)
    // superposition: H|0> has equal weight
    expect(prob(final('superposition', 0))[0]).toBeCloseTo(0.5, 5)
    // gates: H Z H = X, so |0> becomes |1>
    expect(prob(final('gates', 0))).toEqual([0, 1])
    // two qubits: X on the right-hand qubit then CX gives |11>
    expect(prob(final('two-qubits', 0))[3]).toBeCloseTo(1, 5)
    // entanglement: Bell state only has |00> and |11>
    const bell = prob(final('entanglement', 0))
    expect(bell[0]).toBeCloseTo(0.5, 5)
    expect(bell[3]).toBeCloseTo(0.5, 5)
    expect(bell[1] + bell[2]).toBeCloseTo(0, 5)
  })

  test('algorithms lesson shows the same circuits as the examples', () => {
    const shown = figures.filter(f => f.lesson === 'algorithms').map(f => JSON.stringify(f.doc))
    for (const id of ['teleportation', 'grover-2', 'shor-15']) expect(shown).toContain(JSON.stringify(EXAMPLES.find(e => e.id === id)!.doc))
  })
})

describe('review fixes', () => {
  test('the Bell-state equation uses the qubit order the lessons teach (q0 is the right-hand factor)', () => {
    const latex = LESSONS.find(l => l.id === 'entanglement')!.blocks.filter((b): b is { math: string } => 'math' in b).map(b => b.math).join(' ')
    expect(latex).toContain(String.raw`(I\otimes H)`)
    expect(latex).not.toContain(String.raw`(H\otimes I)`)
  })

  test('lessons do not overstate what gates can do', () => {
    const all = LESSONS.flatMap(l => l.blocks.flatMap(texts)).join(' ')
    expect(all).not.toContain('Controlled gates are the only place')
    expect(all).not.toContain('Together with H, Toffoli is enough')
  })

  test('every number a lesson quotes about a figure is what the simulator gives', () => {
    const at = (lesson: string, index: number) => {
      const f = figures.filter(x => x.lesson === lesson)[index]
      const end = Math.max(0, ...f.doc.items.filter(i => i.name !== 'measure').map(i => i.column + 1))
      return stateAt(f.doc, end).state!
    }
    const p = (z: { re: number; im: number }) => z.re * z.re + z.im * z.im
    const r = Math.SQRT1_2
    const close = (z: { re: number; im: number }, re: number, im: number) => {
      expect(z.re).toBeCloseTo(re, 9)
      expect(z.im).toBeCloseTo(im, 9)
    }
    // qubit: X turns |0> into |1>
    expect(at('qubit', 0).map(p)).toEqual([0, 1])
    // superposition: after H both amplitudes are 0.707; H then S turns the |1> amplitude by 90 degrees
    close(at('superposition', 0)[0], r, 0)
    close(at('superposition', 0)[1], r, 0)
    close(at('superposition', 1)[1], 0, r)
    expect(at('superposition', 1).map(p)[0]).toBeCloseTo(0.5, 9)
    // gates: RX(pi/2) gives (|0> - i|1>)/sqrt2
    close(at('gates', 1)[0], r, 0)
    close(at('gates', 1)[1], 0, -r)
    // measurement: H before the measure is an even superposition
    expect(at('measurement', 0).map(p)[0]).toBeCloseTo(0.5, 9)
    // two qubits: q0 is the right-hand bit, so X on q0 then SWAP gives |10>
    expect(at('two-qubits', 1).map(p)).toEqual([0, 0, 1, 0])
    // interference: H H returns |0>; H Z H gives |1>
    expect(at('interference', 0).map(p)[0]).toBeCloseTo(1, 9)
    expect(at('interference', 1).map(p)[1]).toBeCloseTo(1, 9)
    // phase kickback: the control (q0) reads 1 with certainty
    const kick = at('interference', 2).map(p)
    expect(kick[1] + kick[3]).toBeCloseTo(1, 9)
    // entanglement: GHZ has only 000 and 111
    const ghz = at('entanglement', 1).map(p)
    expect(ghz[0]).toBeCloseTo(0.5, 9)
    expect(ghz[7]).toBeCloseTo(0.5, 9)
    // three qubits: both controls set flips the target (111), and three Hadamards give 1/8 each
    expect(at('three-qubits', 0).map(p)[7]).toBeCloseTo(1, 9)
    for (const x of at('three-qubits', 1).map(p)) expect(x).toBeCloseTo(0.125, 9)
  })

  test('the numbers in the algorithms lesson are right', () => {
    const grover = (k: number, n: number) => Math.sin((2 * k + 1) * Math.asin(1 / Math.sqrt(n))) ** 2
    expect(grover(1, 4)).toBeCloseTo(1, 9) // N = 4: one round
    expect(grover(2, 8)).toBeCloseTo(0.9453125, 7) // N = 8: two rounds, about 0.945
    expect(grover(0, 8)).toBeCloseTo(0.125, 9) // before any round, 1/8
    expect(Math.asin(0.5) * 180 / Math.PI).toBeCloseTo(30, 9) // theta for N = 4
    // the period of 2^x mod 15 is 4, and the factors come from gcd(2^2 +- 1, 15)
    const powers = [0, 1, 2, 3, 4].map(x => 2 ** x % 15)
    expect(powers).toEqual([1, 2, 4, 8, 1])
    const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
    expect([gcd(3, 15), gcd(5, 15)]).toEqual([3, 5])
  })
})

