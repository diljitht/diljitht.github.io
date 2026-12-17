import { describe, expect, test } from 'vitest'
import { MIN, SPLIT, PAD, clampLower, fitLayout, clampSide, clampState, defaultLayout, parseLayout, type PanelId } from './layout.ts'

const all = new Set<PanelId>(['gates', 'circuit', 'state', 'results', 'tools'])

describe('panel sizes', () => {
  test('the defaults fit a 1366 wide window with room to spare', () => {
    const l = defaultLayout()
    const centre = 1366 - 2 * PAD - l.gates - l.tools - 2 * SPLIT
    expect(centre).toBeGreaterThanOrEqual(MIN.state + MIN.results + SPLIT)
  })

  test.each([1000, 1366, 1920])('a side panel dragged to any extreme still leaves the centre its minimum at %i', width => {
    const l = defaultLayout()
    for (const want of [-500, 0, 84, 400, 5000]) {
      for (const which of ['gates', 'tools'] as const) {
        const got = clampSide(l, which, want, width, all)
        expect(got).toBeGreaterThanOrEqual(MIN[which])
        const other = which === 'gates' ? l.tools : l.gates
        expect(width - 2 * PAD - got - other - 2 * SPLIT).toBeGreaterThanOrEqual(Math.min(MIN.state + MIN.results + SPLIT, width))
      }
    }
  })

  test('a floating neighbour frees its width', () => {
    const l = defaultLayout()
    const docked = new Set(all)
    docked.delete('tools')
    expect(clampSide(l, 'gates', 5000, 1366, docked)).toBeGreaterThan(clampSide(l, 'gates', 5000, 1366, all))
  })

  test('State never takes the width Results needs, and the lower row never eats the circuit', () => {
    expect(clampState(5000, 700)).toBe(700 - MIN.results - SPLIT)
    expect(clampState(10, 700)).toBe(MIN.state)
    expect(clampLower(5000, 600)).toBeLessThanOrEqual(600 - 120 - SPLIT)
    expect(clampLower(0, 600)).toBeGreaterThanOrEqual(110)
  })

  test.each([
    ['not json', '{'],
    ['wrong type', '5'],
    ['missing fields', '{"gates": 100}'],
    ['not numbers', '{"gates":"a","tools":1,"lower":1,"state":1,"floating":{}}'],
    ['absurd sizes', '{"gates":1e9,"tools":-5,"lower":1,"state":1,"floating":{}}'],
    ['unknown floating panel', '{"gates":100,"tools":300,"lower":200,"state":500,"floating":{"evil":{"x":0,"y":0,"w":1,"h":1}}}'],
  ])('a bad saved layout (%s) gives the defaults', (_, text) => expect(parseLayout(text)).toEqual(defaultLayout()))

  test('a good saved layout round-trips and floating positions are kept inside the window', () => {
    const l = { ...defaultLayout(), gates: 120, floating: { tools: { x: 50, y: 60, w: 300, h: 400 } } }
    expect(parseLayout(JSON.stringify(l))).toEqual(l)
  })
})

describe('fitLayout', () => {
  test('a layout saved on a big screen is shrunk to fit a small window', () => {
    const fitted = fitLayout({ gates: 900, tools: 1200, state: 3000, lower: 1500, wide: false, floating: {} }, 1366, 768)
    const rowWidth = 1366 - 12 - fitted.gates - fitted.tools - 12
    expect(fitted.gates + fitted.tools + MIN.circuit + 12 + 12).toBeLessThanOrEqual(1366)
    expect(rowWidth).toBeGreaterThanOrEqual(MIN.state + MIN.results)
    expect(fitted.state).toBeLessThanOrEqual(rowWidth - MIN.results - 6)
    expect(fitted.lower).toBeLessThanOrEqual(768 - 72 - 120 - 6)
  })
  test('floating windows that are off-screen are pulled back in', () => {
    const fitted = fitLayout({ ...defaultLayout(), floating: { tools: { x: 1700, y: -4000, w: 300, h: 300 } } }, 1200, 700)
    expect(fitted.floating.tools!.x).toBeLessThanOrEqual(1200 - 80)
    expect(fitted.floating.tools!.y).toBeGreaterThanOrEqual(0)
  })
  test('a layout that already fits comes back unchanged', () => {
    const d = defaultLayout()
    expect(fitLayout(d, 1920, 1080)).toEqual(d)
  })
})

describe('default split of State and Results', () => {
  test('the default gives State and Results equal widths (no fixed State width) and survives fitting and saving', () => {
    expect(defaultLayout().state).toBeNull()
    expect(fitLayout(defaultLayout(), 1366, 768).state).toBeNull()
    expect(parseLayout(JSON.stringify(defaultLayout())).state).toBeNull()
    expect(parseLayout(JSON.stringify({ ...defaultLayout(), state: 400 })).state).toBe(400)
  })
})
