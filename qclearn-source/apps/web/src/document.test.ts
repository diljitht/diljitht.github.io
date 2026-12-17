import { act, renderHook } from '@testing-library/react'
// @vitest-environment jsdom
import { describe, expect, test } from 'vitest'
import {
  type Doc, addWire, emptyDoc, move, moveWire, place, remove, removeWire, setParam, toCircuit, useHistory,
} from './document.ts'
import { parse, serialize } from './files.ts'

const wires = (doc: Doc) => doc.items.map(i => i.wires)
const build = (...steps: [string, number, number][]) =>
  steps.reduce((d, [name, wire, column]) => place(d, name, wire, column), emptyDoc())

describe('editing', () => {
  test('a new circuit has two wires', () => expect(emptyDoc()).toEqual({ qubits: 2, clbits: 0, items: [] }))

  test('a two-wire gate takes neighbouring wires, shifted to fit', () => {
    expect(wires(build(['cx', 0, 0]))).toEqual([[0, 1]])
    expect(wires(build(['cx', 1, 0]))).toEqual([[0, 1]])
  })

  test('a gate needing more wires than exist is refused', () => {
    const doc = emptyDoc()
    expect(place(doc, 'ccx', 0, 0)).toBe(doc)
    expect(place(doc, 'nonsense', 0, 0)).toBe(doc)
  })

  test('an occupied cell pushes the new gate right', () => {
    expect(build(['h', 0, 0], ['x', 0, 0]).items.map(i => i.column)).toEqual([0, 1])
  })

  test('a barrier covers every wire', () => expect(wires(build(['barrier', 1, 0]))).toEqual([[0, 1]]))

  test('rotations start at pi/2 and can be changed', () => {
    const doc = build(['rx', 0, 0])
    expect(doc.items[0].params).toEqual([Math.PI / 2])
    const id = doc.items[0].id
    expect(setParam(doc, id, 0, Math.PI).items[0].params).toEqual([Math.PI])
    expect(setParam(doc, id, 0, NaN)).toBe(doc)
  })

  test('moving a gate keeps its shape; moving nowhere changes nothing', () => {
    const doc = addWire(build(['cx', 0, 0]))
    const id = doc.items[0].id
    expect(move(doc, id, 1, 2).items[0]).toMatchObject({ wires: [1, 2], column: 2 })
    expect(move(doc, id, 0, 0)).toBe(doc)
  })

  test('dropping one end of a gate onto the other swaps them', () => {
    const doc = build(['cx', 0, 0])
    expect(wires(moveWire(doc, doc.items[0].id, 0, 1))).toEqual([[1, 0]])
  })

  test('an end cannot be moved onto a wire that another gate in that column uses', () => {
    let doc = addWire(build(['cx', 0, 0]))
    doc = place(doc, 'h', 2, 0)
    expect(moveWire(doc, doc.items[0].id, 1, 2)).toBe(doc)
  })

  test('removing a wire drops its gates and renumbers the ones below', () => {
    let doc = addWire(emptyDoc())
    doc = place(place(doc, 'cx', 0, 0), 'h', 2, 1)
    const after = removeWire(doc, 1)
    expect([after.qubits, wires(after)]).toEqual([2, [[1]]])
    expect(remove(after, after.items[0].id).items).toEqual([])
    const one = removeWire(emptyDoc(), 1)
    expect(removeWire(one, 0)).toBe(one)
  })

  test('the circuit is ordered by column then wire', () => {
    const qc = toCircuit(build(['x', 0, 1], ['z', 1, 0], ['h', 0, 0], ['measure', 1, 2]))
    expect(qc.data.map(i => i.operation.name)).toEqual(['h', 'z', 'x', 'measure'])
    // The first measure gets a classical wire of its own.
    expect(qc.num_clbits).toBe(1)
    expect(toCircuit(build(['h', 0, 0])).num_clbits).toBe(0)
  })

  test('undo and redo', () => {
    const { result } = renderHook(() => useHistory(emptyDoc()))
    const first = result.current.doc
    act(() => result.current.set(place(result.current.doc, 'h', 0, 0)))
    act(() => result.current.set(result.current.doc))
    act(() => result.current.undo())
    expect(result.current.doc).toBe(first)
    expect(result.current.canUndo).toBe(false)
    act(() => result.current.redo())
    expect(result.current.doc.items).toHaveLength(1)
  })
})

describe('files', () => {
  test('a saved circuit opens again', () => {
    const doc = build(['h', 0, 0], ['cx', 0, 1], ['rx', 1, 2], ['barrier', 0, 3], ['measure', 0, 4])
    expect(parse(serialize(doc))).toEqual(doc)
  })

  const file = (extra: object, items: object[] = []) =>
    JSON.stringify({ format: 'qclearn', version: 1, qubits: 2, items, ...extra })
  const h = { id: 'a', column: 0, name: 'h', wires: [0], params: [] }

  test.each([
    ['not JSON', 'hello'],
    ['another JSON file', '{}'],
    ['too many wires', file({ qubits: 25 })],
    ['unknown gate', file({}, [{ ...h, name: 'evil' }])],
    ['prototype name', file({}, [{ ...h, name: 'constructor' }])],
    ['wire out of range', file({}, [{ ...h, wires: [2] }])],
    ['wrong wire count', file({}, [{ ...h, name: 'cx' }])],
    ['missing angle', file({}, [{ ...h, name: 'rx' }])],
    ['huge column', file({}, [{ ...h, column: 1e9 }])],
    ['overlap', file({}, [h, { ...h, id: 'b' }])],
    ['duplicate id', file({}, [h, { ...h, wires: [1] }])],
    ['too many gates', file({}, Array.from({ length: 1001 }, (_, i) => ({ ...h, id: `${i}`, column: i })))],
    ['huge file', ' '.repeat(2_000_000)],
  ])('%s is refused', (_, text) => {
    expect(() => parse(text)).toThrow()
  })
})
