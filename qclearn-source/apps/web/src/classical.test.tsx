// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import { MAX_CLBITS, MAX_QUBITS, addClbit, emptyDoc, nextClbit, place, removeClbit, removeWire, setClbit, toCircuit, type Doc } from './document.ts'
import { execute } from './execute.ts'
import { parse, serialize } from './files.ts'
import type { Runner } from './runner.ts'

vi.mock('./math.ts', () => ({ typeset: async () => null }))
const direct: Runner = { run: async (doc, shots) => execute(doc, shots), cancel: () => {} }
beforeEach(() => localStorage.clear())
afterEach(cleanup)
const button = (name: string | RegExp) => screen.getByRole('button', { name })
type User = ReturnType<typeof userEvent.setup>
async function put(user: User, title: string, cell: string) {
  await user.click(button(title))
  await user.click(button(cell))
}

describe('classical wires in the document', () => {
  test('a circuit starts with none, and a measure brings the first one with it', () => {
    expect(emptyDoc().clbits).toBe(0)
    const doc = place(emptyDoc(), 'measure', 0, 0)
    expect(doc.clbits).toBe(1)
    expect(doc.items[0].clbit).toBe(0)
  })

  test('each new measure takes the first classical wire nobody writes to, and adds one when all are used', () => {
    let doc = place(emptyDoc(), 'measure', 0, 0)
    doc = place(doc, 'measure', 1, 0)
    expect(doc.items.map(i => i.clbit)).toEqual([0, 1])
    expect(doc.clbits).toBe(2)
    doc = addClbit(doc)
    expect(nextClbit(doc)).toEqual({ clbit: 2, clbits: 3 })
  })

  test('at the limit a new measure shares the last wire instead of adding another', () => {
    let doc: Doc = { ...emptyDoc(), clbits: MAX_CLBITS }
    for (let c = 0; c < MAX_CLBITS; c++) doc = { ...doc, items: [...doc.items, { id: `m${c}`, column: c, name: 'measure', wires: [0], params: [], clbit: c }] }
    expect(nextClbit(doc)).toEqual({ clbit: MAX_CLBITS - 1, clbits: MAX_CLBITS })
    expect(addClbit(doc).clbits).toBe(MAX_CLBITS)
  })

  test('a measure can be pointed at another classical wire', () => {
    let doc = addClbit(addClbit(place(emptyDoc(), 'measure', 0, 0)))
    expect(doc.clbits).toBe(3)
    doc = setClbit(doc, doc.items[0].id, 2)
    expect(doc.items[0].clbit).toBe(2)
    expect(setClbit(doc, doc.items[0].id, 9)).toBe(doc)
  })

  test('removing a classical wire removes the measures that wrote to it and moves the later ones up', () => {
    let doc = place(place(place(emptyDoc(), 'measure', 0, 0), 'measure', 1, 0), 'h', 0, 1)
    doc = addClbit(doc)
    doc = setClbit(doc, doc.items[1].id, 2)
    // c0 cannot be removed; c1 can.
    expect(removeClbit(doc, 0)).toBe(doc)
    const after = removeClbit(doc, 1)
    expect(after.clbits).toBe(doc.clbits - 1)
    expect(after.items.filter(i => i.name === 'measure').map(i => i.clbit)).toEqual([0, 1])
    expect(after.items.some(i => i.name === 'h')).toBe(true)
  })

  test('the library circuit writes each measure to its own classical wire', () => {
    let doc = place(emptyDoc(), 'measure', 1, 0)
    doc = addClbit(doc)
    doc = setClbit(doc, doc.items[0].id, 1)
    const qc = toCircuit(doc)
    expect(qc.num_clbits).toBe(2)
    expect(qc.find_bit(qc.data[0].clbits[0]).index).toBe(1)
  })

  test('the result lands in the right bit of the counts', () => {
    // X on q0, then q0 is measured into c1 of two classical wires: the counts read 10 (c1 = 1, c0 = 0).
    let doc = place(emptyDoc(), 'x', 0, 0)
    doc = addClbit(addClbit(doc))
    doc = place(doc, 'measure', 0, 1)
    doc = setClbit(doc, doc.items[1].id, 1)
    expect(execute(doc, 50).counts).toEqual({ '10': 50 })
  })

  test('classical wires added but never written do not change the counts of a circuit with no measures', () => {
    const doc = addClbit(addClbit(place(emptyDoc(), 'x', 0, 0)))
    expect(execute(doc, 20).counts).toEqual({ '01': 20 })
  })
})

describe('classical wires in files', () => {
  test('they are saved and opened again', () => {
    let doc = place(place(emptyDoc(), 'h', 0, 0), 'measure', 0, 1)
    doc = addClbit(doc)
    doc = setClbit(doc, doc.items[1].id, 1)
    const text = serialize(doc)
    expect(JSON.parse(text)).toMatchObject({ format: 'qclearn', version: 5, clbits: 2 })
    expect(parse(text)).toEqual(doc)
  })

  test('a file from before classical wires still opens: each measure writes to the bit with its wire number', () => {
    const old = JSON.stringify({ format: 'qclearn', version: 4, qubits: 3, items: [{ id: 'a', column: 0, name: 'measure', wires: [2], params: [] }] })
    const doc = parse(old)
    expect(doc.clbits).toBe(3)
    expect(doc.items[0].clbit).toBe(2)
    expect(parse(JSON.stringify({ format: 'qclearn', version: 4, qubits: 3, items: [] })).clbits).toBe(0)
  })

  test.each([
    ['a measure with no classical wire', { version: 5, clbits: 1, items: [{ id: 'a', column: 0, name: 'measure', wires: [0], params: [] }] }],
    ['a measure pointing past the classical wires', { version: 5, clbits: 1, items: [{ id: 'a', column: 0, name: 'measure', wires: [0], params: [], clbit: 1 }] }],
    ['a gate that names a classical wire', { version: 5, clbits: 1, items: [{ id: 'a', column: 0, name: 'h', wires: [0], params: [], clbit: 0 }] }],
    ['too many classical wires', { version: 5, clbits: 99, items: [] }],
    ['an old file that names a classical wire', { version: 4, items: [{ id: 'a', column: 0, name: 'measure', wires: [0], params: [], clbit: 0 }] }],
  ])('%s is refused', (_, extra) => {
    expect(() => parse(JSON.stringify({ format: 'qclearn', qubits: 2, ...extra }))).toThrow()
  })
})

describe('classical wires on screen', () => {
  test('placing a measure draws a classical wire, and the Gate panel lets you choose where its result goes', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    expect(button('Remove classical wire c0')).toBeDisabled()
    expect(button('Add classical wire')).toBeEnabled()
    await put(user, 'Pauli X', 'wire q0 column 0')
    await put(user, 'Measure', 'wire q0 column 1')
    expect(button('Remove classical wire c0')).toBeDisabled()
    await user.click(button('Add classical wire'))
    expect(button('Remove classical wire c1')).toBeTruthy()
    await user.click(button('MEASURE gate on q0'))
    await user.selectOptions(within(screen.getByRole('region', { name: 'Gate details' })).getByRole('combobox', { name: 'Store result in' }), 'c1')
    await user.click(button('Run'))
    expect(await screen.findByText('10')).toBeTruthy()
  })

  test('the wires start short and grow with the gates', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    const cells = () => document.querySelectorAll('[data-wire="0"]').length
    const before = cells()
    expect(before).toBeLessThanOrEqual(6)
    await put(user, 'Hadamard', 'wire q0 column 3')
    expect(cells()).toBeGreaterThan(before)
  })

  test('removing a classical wire from the screen removes its measure', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await put(user, 'Measure', 'wire q0 column 0')
    await user.click(button('Add classical wire'))
    await user.click(button('MEASURE gate on q0'))
    await user.selectOptions(within(screen.getByRole('region', { name: 'Gate details' })).getByRole('combobox', { name: 'Store result in' }), 'c1')
    await user.click(button('Remove classical wire c1'))
    expect(screen.queryByRole('button', { name: 'MEASURE gate on q0' })).toBeNull()
  })
})

describe('the [+] and [x] beside the wires', () => {
  test('q0 and c0 cannot be removed, in the document or on screen', () => {
    const doc = addClbit(place(emptyDoc(), 'measure', 0, 0))
    expect(removeWire(doc, 0)).toBe(doc)
    expect(removeClbit(doc, 0)).toBe(doc)
  })

  test('only the last wire of each kind has a [+], and it moves down as wires are added', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    expect(screen.getAllByRole('button', { name: 'Add wire' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Add classical wire' })).toHaveLength(1)
    expect(button('Add wire').closest('.wire-name')).toHaveTextContent('q1')
    await user.click(button('Add wire'))
    expect(screen.getAllByRole('button', { name: 'Add wire' })).toHaveLength(1)
    expect(button('Add wire').closest('.wire-name')).toHaveTextContent('q2')
    await user.click(button('Add classical wire'))
    expect(button('Add classical wire').closest('.wire-name')).toHaveTextContent('c0')
    await user.click(button('Add classical wire'))
    expect(button('Add classical wire').closest('.wire-name')).toHaveTextContent('c1')
  })

  test('at the limit the [+] on q7 and c7 is greyed out, and the [x] on q0 and c0 always is', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    expect(button('Add wire')).toBeEnabled()
    for (let i = 0; i < MAX_QUBITS - 2; i++) await user.click(button('Add wire'))
    expect(button('Add wire')).toBeDisabled()
    expect(button('Add wire').closest('.wire-name')).toHaveTextContent('q7')
    expect(button('Remove wire q0')).toBeDisabled()
    expect(button('Remove wire q7')).toBeEnabled()
    for (let i = 0; i < MAX_CLBITS; i++) await user.click(button('Add classical wire'))
    expect(button('Add classical wire')).toBeDisabled()
    expect(button('Add classical wire').closest('.wire-name')).toHaveTextContent('c7')
    expect(button('Remove classical wire c0')).toBeDisabled()
    expect(button('Remove classical wire c7')).toBeEnabled()
  })
})
