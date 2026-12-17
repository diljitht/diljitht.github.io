// @vitest-environment jsdom
import { c } from 'qclearn'
import { describe, expect, test } from 'vitest'
import { emptyDoc, place, setParam } from './document.ts'
import { diracLatex, diracText, qsphere, stateAt } from './state.ts'

const build = (...steps: [string, number, number][]) => steps.reduce((d, [n, w, col]) => place(d, n, w, col), emptyDoc())
const bell = () => build(['h', 0, 0], ['cx', 0, 1])
const S = Math.SQRT1_2

describe('state at a point', () => {
  test('column 0 is all zeros, and past the end is the final state', () => {
    expect(stateAt(bell(), 0).state![0].re).toBeCloseTo(1, 9)
    const mid = stateAt(bell(), 1).state!
    expect(mid[0].re).toBeCloseTo(S, 9)
    expect(mid[1].re).toBeCloseTo(S, 9)
    const end = stateAt(bell(), 50).state!
    expect([end[0].re, end[3].re]).toEqual([expect.closeTo(S, 9), expect.closeTo(S, 9)])
    expect(end[1].re).toBeCloseTo(0, 9)
  })

  test('a rotation by a plain number is applied', () => {
    let doc = build(['rx', 0, 0])
    doc = setParam(doc, doc.items[0].id, 0, Math.PI)
    expect(stateAt(doc, 5).state![1].im).toBeCloseTo(-1, 9)
  })

  test('a measure or reset clamps the probe and says why', () => {
    const doc = build(['h', 0, 0], ['measure', 0, 1], ['x', 1, 2])
    const at = stateAt(doc, 5)
    expect(at.limit).toBe(1)
    expect(at.note).toMatch(/measure/i)
    expect(at.state![0].re).toBeCloseTo(S, 9)
    expect(stateAt(doc, 1).note).toBeNull()
    const reset = build(['x', 0, 0], ['reset', 0, 1])
    expect(stateAt(reset, 3).limit).toBe(1)
  })
})

describe('Dirac notation', () => {
  test('a Bell pair factors the common size out', () => {
    const state = stateAt(bell(), 9).state!
    expect(diracLatex(state, 2).latex).toBe('\\frac{1}{\\sqrt{2}}\\left(|00\\rangle + |11\\rangle\\right)')
    expect(diracText(state, 2).text).toBe('0.707|00⟩ + 0.707|11⟩')
  })

  test('basis states, signs and quarter turns', () => {
    expect(diracLatex([c(0), c(1)], 1).latex).toBe('|1\\rangle')
    expect(diracLatex([c(S), c(-S)], 1).latex).toBe('\\frac{1}{\\sqrt{2}}\\left(|0\\rangle - |1\\rangle\\right)')
    expect(diracLatex([c(S), c(0, S)], 1).latex).toBe('\\frac{1}{\\sqrt{2}}\\left(|0\\rangle + i|1\\rangle\\right)')
    expect(diracLatex([c(S), c(0, -S)], 1).latex).toContain('- i|1\\rangle')
  })

  test('other phases are written as e to the i pi over d', () => {
    const t = c(Math.cos(Math.PI / 4) * S, Math.sin(Math.PI / 4) * S)
    expect(diracLatex([c(S), t], 1).latex).toContain('e^{i\\frac{\\pi}{4}}|1\\rangle')
    expect(diracText([c(S), t], 1).text).toContain('e^(i·0.25π)')
  })

  test('unequal sizes keep their own coefficients (a W state)', () => {
    const w = Math.sqrt(1 / 3)
    const state = [c(0), c(w), c(w), c(0), c(w), c(0), c(0), c(0)]
    expect(diracLatex(state, 3).latex).toBe('\\frac{1}{\\sqrt{3}}\\left(|001\\rangle + |010\\rangle + |100\\rangle\\right)')
    expect(diracLatex([c(Math.sqrt(0.75)), c(0.5)], 1).latex).toBe('\\frac{\\sqrt{3}}{2}|0\\rangle + \\frac{1}{2}|1\\rangle')
  })

  test('more than 8 terms shows the 8 biggest and counts the rest', () => {
    const amps = Array.from({ length: 16 }, (_, i) => c(i < 12 ? 0.2 : 0.1))
    const norm = Math.sqrt(amps.reduce((s, a) => s + a.re ** 2, 0))
    const out = diracLatex(amps.map(a => c(a.re / norm)), 4)
    expect(out.hidden).toBe(8)
    expect(out.latex).toContain('\\cdots')
    expect(out.latex.match(/\\rangle/g)).toHaveLength(8)
  })

  test('an odd amplitude falls back to decimals', () => {
    expect(diracLatex([c(0.6), c(0.8)], 1).latex).toBe('0.6|0\\rangle + 0.8|1\\rangle')
  })
})

describe('Q-sphere points', () => {
  test('zeros at the top, ones at the bottom, size by probability, colour by phase', () => {
    const points = qsphere([c(S), c(0), c(0), c(0, S)], 2)
    expect(points.map(p => p.bits)).toEqual(['00', '11'])
    expect(points[0].z).toBeCloseTo(1, 9)
    expect(points[1].z).toBeCloseTo(-1, 9)
    expect(points[0].probability).toBeCloseTo(0.5, 9)
    expect(points[0].hue).toBeCloseTo(0, 9)
    expect(points[1].hue).toBeCloseTo(90, 9)
    expect(points[0].radius).toBeCloseTo(points[1].radius, 9)
  })

  test('states of the same weight are spread round a ring', () => {
    const points = qsphere([c(0), c(S), c(S), c(0)], 2)
    expect(points.map(p => p.bits)).toEqual(['01', '10'])
    expect(points[0].z).toBeCloseTo(0, 9)
    expect(points[0].x).toBeCloseTo(-points[1].x, 9)
  })

  test('negative phase wraps into 0 to 360', () => {
    expect(qsphere([c(0), c(-S, 0), c(0), c(S)], 2)[0].hue).toBeCloseTo(180, 9)
  })
})

describe('plain text details', () => {
  test('a size of exactly one is left out before a phase', () => {
    const phase = c(Math.cos(-Math.PI / 4), Math.sin(-Math.PI / 4))
    expect(diracText([phase, c(0)], 1).text).toBe('e^(i·-0.25π)|0⟩')
  })
})
