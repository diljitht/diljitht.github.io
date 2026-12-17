// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import { PLACEABLE, emptyDoc, place } from './document.ts'
import { execute } from './execute.ts'
import { parse, serialize } from './files.ts'
import type { Runner } from './runner.ts'

vi.mock('./math.ts', () => ({ typeset: async () => null }))
const direct: Runner = { run: async (doc, shots) => execute(doc, shots), cancel: () => {} }
beforeEach(() => localStorage.clear())
afterEach(cleanup)

const KEPT = ['h', 'x', 'y', 'z', 's', 't', 'rx', 'ry', 'rz', 'cx', 'cz', 'swap', 'ccx', 'measure', 'reset', 'barrier']
const file = (extra: object = {}) =>
  JSON.stringify({ format: 'qclearn', version: 3, qubits: 2, items: [{ id: 'a', column: 0, name: 'h', wires: [0], params: [] }], angles: {}, gates: [], observables: [], noise: { on: false, gate: 0.01, readout: 0.02, kind: 'depolarizing', t1: 50, t2: 70, time: 0.1 }, ...extra })

describe('what a beginner sees', () => {
  test('only the kept gates can be placed', () => {
    expect([...PLACEABLE].sort()).toEqual([...KEPT].sort())
    expect(place(emptyDoc(), 'sdg', 0, 0).items).toHaveLength(0)
  })

  test('the palette has the kept gates and no "More gates"', () => {
    render(<App runner={direct} />)
    expect(screen.queryByText('More gates')).toBeNull()
    const chips = document.querySelectorAll('.palette .chip')
    expect(chips).toHaveLength(KEPT.length)
  })

  test('the Tools panel is a plain Gate panel with no tabs and no advanced controls', () => {
    render(<App runner={direct} />)
    expect(screen.getByRole('group', { name: 'Gate' })).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Gate' })).queryByRole('tablist')).toBeNull()
    for (const name of [/noise/i, /angles/i, /custom/i, /expect/i, /^code$/i, /export/i]) expect(screen.queryByRole('tab', { name })).toBeNull()
    // The only export is the Python one, in its own panel; the Gate panel has none.
    expect(within(screen.getByRole('group', { name: 'Gate' })).queryByRole('button', { name: /export/i })).toBeNull()
    expect(within(screen.getByRole('group', { name: 'Python' })).getByRole('button', { name: 'Export' })).toBeInTheDocument()
  })
})

describe('files', () => {
  test('a basic circuit saves and opens again', () => {
    const doc = place(emptyDoc(), 'h', 0, 0)
    expect(parse(serialize(doc))).toEqual(doc)
  })

  test('an older file that only uses kept gates still opens', () => {
    expect(parse(file()).items).toHaveLength(1)
    expect(parse(JSON.stringify({ format: 'qclearn', version: 1, qubits: 1, items: [] })).qubits).toBe(1)
  })

  test.each([
    ['custom gates', { gates: [{ name: 'flip', qubits: 1, steps: [{ name: 'x', wires: [0], params: [] }] }] }],
    ['named angles', { angles: { theta: 1 } }],
    ['observables', { observables: ['ZZ'] }],
    ['noise that is on', { noise: { on: true, gate: 0.01, readout: 0.02, kind: 'depolarizing', t1: 50, t2: 70, time: 0.1 } }],
    ['a condition', { items: [{ id: 'a', column: 0, name: 'x', wires: [0], params: [], condition: { bit: 0, value: 1 } }] }],
    ['a removed gate', { items: [{ id: 'a', column: 0, name: 'sdg', wires: [0], params: [] }] }],
    ['an angle expression', { items: [{ id: 'a', column: 0, name: 'rx', wires: [0], params: ['2*theta'] }] }],
  ])('a file with %s is refused', (_, extra) => {
    expect(() => parse(file(extra))).toThrow(/isn't a valid QCLearn circuit/)
  })

  test('a document from before that used a removed feature starts empty and is kept as a backup', () => {
    const old = file({ gates: [{ name: 'flip', qubits: 1, steps: [{ name: 'x', wires: [0], params: [] }] }] })
    localStorage.setItem('qclearn', old)
    render(<App runner={direct} />)
    expect(localStorage.getItem('qclearn-backup')).toBe(old)
    expect(document.querySelectorAll('.node')).toHaveLength(0)
    expect(screen.getByRole('status', { name: 'Message' })).toHaveTextContent(/features this site no longer has/i)
  })

  test('a file with 8 wires opens and one with 9 is refused', () => {
    const make = (qubits: number) => JSON.stringify({ format: 'qclearn', version: 4, qubits, items: [] })
    expect(parse(make(8)).qubits).toBe(8)
    expect(() => parse(make(9))).toThrow(/isn't a valid/)
  })

  test('an infinite angle in a file is refused', () => {
    const bad = '{"format":"qclearn","version":4,"qubits":1,"items":[{"id":"a","column":0,"name":"rx","wires":[0],"params":[1e999]}]}'
    expect(() => parse(bad)).toThrow(/isn't a valid/)
  })
})

describe('the earlier name', () => {
  test('a file or saved circuit made when the site was called qweave still opens, and new ones are written as qclearn', () => {
    const doc = parse(JSON.stringify({ format: 'qweave', version: 4, qubits: 2, items: [] }))
    expect(doc.qubits).toBe(2)
    expect(JSON.parse(serialize(doc)).format).toBe('qclearn')
    expect(() => parse(JSON.stringify({ format: 'other', version: 4, qubits: 2, items: [] }))).toThrow()
  })
})
