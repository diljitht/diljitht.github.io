// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { App } from './App.tsx'
import { PLACEABLE } from './document.ts'
import { gateInfo } from './help.ts'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const gone = (name: string) => expect(screen.queryByRole('button', { name })).toBeNull()

async function placeGate(user: ReturnType<typeof userEvent.setup>, title: string, cell: string) {
  await user.click(button(title))
  await user.click(button(cell))
}

describe('editor', () => {
  test('choose a gate, click a cell, see it explained, undo it', async () => {
    const user = userEvent.setup()
    render(<App />)
    await placeGate(user, 'Hadamard', 'wire q0 column 0')
    expect(button('H gate on q0')).toBeInTheDocument()
    expect(screen.getByText(/equal mix of 0 and 1/i)).toBeInTheDocument()
    await user.keyboard('{Control>}z{/Control}')
    gone('H gate on q0')
    await user.keyboard('{Control>}y{/Control}')
    expect(button('H gate on q0')).toBeInTheDocument()
  })

  test('Delete removes the selected gate', async () => {
    const user = userEvent.setup()
    render(<App />)
    await placeGate(user, 'Pauli X', 'wire q1 column 0')
    await user.keyboard('{Delete}')
    gone('X gate on q1')
  })

  test('wires can be added and removed', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(button('Add wire'))
    await user.click(button('Remove wire q2'))
    gone('wire q2 column 0')
    await user.click(button('Remove wire q1'))
    expect(button('Remove wire q0')).toBeDisabled()
  })

  test('angles are edited as multiples of pi', async () => {
    const user = userEvent.setup()
    render(<App />)
    await placeGate(user, 'Rotate around X', 'wire q0 column 0')
    const field = screen.getByLabelText(/theta/i)
    expect(field).toHaveValue('0.5')
    await user.clear(field)
    await user.type(field, '1{Enter}')
    expect(screen.getByLabelText(/theta/i)).toHaveValue('1')
    expect(screen.getAllByText('RX(π)').length).toBeGreaterThan(0)
  })

  test('the wires of a gate can be changed without dragging', async () => {
    const user = userEvent.setup()
    render(<App />)
    await placeGate(user, 'Controlled NOT', 'wire q0 column 0')
    await user.selectOptions(screen.getByLabelText('Control'), '1')
    expect(screen.getByLabelText('Target')).toHaveValue('0')
  })

  test('a gate that does not fit says why', async () => {
    const user = userEvent.setup()
    render(<App />)
    await placeGate(user, 'Toffoli', 'wire q0 column 0')
    expect(screen.getByRole('status', { name: 'Message' })).toHaveTextContent('needs 3 wires')
  })

  test('every gate on the palette is explained', () => {
    for (const name of PLACEABLE) {
      expect(gateInfo(name).title, name).toBeTruthy()
      expect(gateInfo(name).text, name).toBeTruthy()
    }
    expect(new Set(PLACEABLE.map(n => gateInfo(n).title)).size).toBe(PLACEABLE.length)
  })
})
