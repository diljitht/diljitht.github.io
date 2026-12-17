// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import { execute } from './execute.ts'
import type { Runner } from './runner.ts'

vi.mock('./math.ts', () => ({ typeset: async () => null }))

const direct: Runner = { run: async (doc, shots) => execute(doc, shots), cancel: () => {} }
beforeEach(() => localStorage.clear())
afterEach(cleanup)
type User = ReturnType<typeof userEvent.setup>
const button = (name: string | RegExp) => screen.getByRole('button', { name })
async function place(user: User, title: string, cell: string) {
  await user.click(button(title))
  await user.click(button(cell))
}
async function bell(user: User) {
  await place(user, 'Hadamard', 'wire q0 column 0')
  await place(user, 'Controlled NOT', 'wire q0 column 1')
}
const panel = () => screen.getByRole('region', { name: 'State at the probe' })

describe('the state probe', () => {
  test('nothing about states is on screen until a probe is placed', () => {
    render(<App runner={direct} />)
    expect(screen.queryByRole('region', { name: 'State at the probe' })).toBeNull()
    expect(document.querySelector('.probe-line')).toBeNull()
  })

  test('a probe after a Bell pair shows the entangled state and two sphere dots', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await bell(user)
    await user.click(button('Show the state before column 2'))
    expect(within(panel()).getByTestId('dirac-text')).toHaveTextContent('0.707|00⟩ + 0.707|11⟩')
    expect(panel().querySelectorAll('.sphere-dot')).toHaveLength(2)
    expect(document.querySelector('.probe-line')).not.toBeNull()
  })

  test('arrow keys move the probe and the state follows', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await bell(user)
    await user.click(button('Show the state before column 2'))
    button(/State probe before column 2/).focus()
    await user.keyboard('{ArrowLeft}')
    expect(within(panel()).getByTestId('dirac-text')).toHaveTextContent('0.707|00⟩ + 0.707|01⟩')
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(within(panel()).getByTestId('dirac-text')).toHaveTextContent('|00⟩')
    expect(panel()).toHaveTextContent('at the start')
  })

  test('Escape and the close button remove the probe', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await bell(user)
    await user.click(button('Show the state before column 1'))
    button(/State probe before column 1/).focus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: 'State at the probe' })).toBeNull()
    await user.click(button('Show the state before column 1'))
    await user.click(button('Hide state'))
    expect(document.querySelector('.probe-line')).toBeNull()
  })

  test('a probe past a measure stops at it and says why', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await place(user, 'Hadamard', 'wire q0 column 0')
    await place(user, 'Measure', 'wire q0 column 1')
    await user.click(button('Show the state before column 3'))
    expect(panel()).toHaveTextContent(/depends on measurement results/)
    expect(button(/State probe before column 1/)).toBeTruthy()
  })

  test('a probe after removing the gates still shows a state', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await place(user, 'Hadamard', 'wire q0 column 0')
    await user.click(button('Show the state before column 3'))
    await user.click(button('H gate on q0'))
    await user.click(button('Delete gate'))
    expect(within(panel()).getByTestId('dirac-text')).toHaveTextContent('|00⟩')
  })
})

describe('review fixes', () => {
  test('palette gates carry no control dots; the dashes say how many wires', () => {
    render(<App runner={direct} />)
    expect(document.querySelector('.chip-controls')).toBeNull()
  })

  test('a keyboard user can reach the probe markers before one is placed', () => {
    render(<App runner={direct} />)
    expect(document.querySelectorAll('.ruler .gap[tabindex="0"]')).toHaveLength(1)
  })

  test('a saved circuit that is too big is kept under another name and the user is told', () => {
    const old = JSON.stringify({ format: 'qclearn', version: 2, qubits: 12, items: [], angles: {}, gates: [], observables: [] })
    localStorage.setItem('qclearn', old)
    render(<App runner={direct} />)
    expect(localStorage.getItem('qclearn-backup')).toBe(old)
    expect(screen.getByText(/couldn't be opened.*kept/i)).toBeTruthy()
  })

  test('the heading names the column the state is really from when the probe is held back', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await place(user, 'Hadamard', 'wire q0 column 0')
    await place(user, 'Measure', 'wire q0 column 1')
    await user.click(button('Show the state before column 3'))
    expect(panel()).toHaveTextContent('State after column 0')
  })

  test('the state text is exact, and removing a gate changes it', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await place(user, 'Hadamard', 'wire q0 column 0')
    await user.click(button('Show the state before column 3'))
    expect(within(panel()).getByTestId('dirac-text').textContent).toBe('0.707|00⟩ + 0.707|01⟩')
    await user.click(button('H gate on q0'))
    await user.click(button('Delete gate'))
    expect(within(panel()).getByTestId('dirac-text').textContent).toBe('|00⟩')
  })

  test('removing a wire while the probe is shown keeps the panel correct', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await place(user, 'Hadamard', 'wire q0 column 0')
    await user.click(button('Show the state before column 3'))
    await user.click(button('Remove wire q1'))
    expect(within(panel()).getByTestId('dirac-text').textContent).toBe('0.707|0⟩ + 0.707|1⟩')
  })

  test('a probe beyond the grid after gates are removed is drawn inside it', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await place(user, 'Hadamard', 'wire q0 column 0')
    await user.click(button('Show the state before column 3'))
    expect(document.querySelectorAll('.ruler .gap.active')).toHaveLength(1)
  })

  test('dragging the probe follows the pointer and lets go on cancel', async () => {
    render(<App runner={direct} />)
    fireEvent.click(button('Show the state before column 1'))
    const handle = button(/State probe before column 1/)
    const bar = handle.parentElement!
    bar.getBoundingClientRect = () => ({ left: 0, top: 0, right: 2000, bottom: 20, width: 2000, height: 20, x: 0, y: 0, toJSON() {} })
    fireEvent.pointerDown(handle, { clientX: 56 })
    fireEvent(window, new MouseEvent('pointermove', { clientX: 56 * 3 }))
    expect(button(/State probe before column 3/)).toBeTruthy()
    fireEvent(window, new Event('pointercancel'))
    fireEvent(window, new MouseEvent('pointermove', { clientX: 56 * 2 }))
    expect(button(/State probe before column 3/)).toBeTruthy()
  })
})
