// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import { execute } from './execute.ts'
import { defaultLayout, parseLayout } from './layout.ts'
import type { Runner } from './runner.ts'

vi.mock('./math.ts', () => ({ typeset: async () => null }))
const direct: Runner = { run: async (doc, shots) => execute(doc, shots), cancel: () => {} }
const downloads: { name: string; type: string; text: Promise<string> }[] = []
beforeEach(() => {
  localStorage.clear()
  downloads.length = 0
  let blob: Blob
  URL.createObjectURL = vi.fn((b: Blob) => ((blob = b), 'blob:x')) as typeof URL.createObjectURL
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push({ name: this.download, type: blob.type, text: blob.text() })
  })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const python = () => screen.getByRole('group', { name: 'Python' })

describe('the Python panel', () => {
  test('sits below the Gate panel, in the same column', () => {
    render(<App runner={direct} />)
    const gate = screen.getByRole('group', { name: 'Gate' })
    expect(gate.parentElement).toBe(python().parentElement)
    expect(gate.compareDocumentPosition(python()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  test('shows the code, and the export button comes after the code', () => {
    render(<App runner={direct} />)
    const code = within(python()).getByLabelText('Python code for this circuit')
    expect(code).toHaveTextContent('qc = QuantumCircuit(2)')
    const exportButton = within(python()).getByRole('button', { name: 'Export' })
    expect(code.compareDocumentPosition(exportButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  test('the code follows the circuit as it is edited and uses the shots chosen', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await user.click(button('Hadamard'))
    await user.click(button('wire q0 column 0'))
    expect(python()).toHaveTextContent('qc.h(0)')
    await user.clear(screen.getByLabelText('Shots'))
    await user.type(screen.getByLabelText('Shots'), '300')
    expect(python()).toHaveTextContent('shots=300')
    await user.click(button('H gate on q0'))
    await user.click(button('Delete gate'))
    expect(python()).not.toHaveTextContent('qc.h(0)')
  })

  test('a shots value that cannot be run does not end up in the code', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await user.clear(screen.getByLabelText('Shots'))
    await user.type(screen.getByLabelText('Shots'), '0')
    expect(python()).toHaveTextContent('shots=1024')
  })

  test('Export downloads exactly the code on screen as circuit.py', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await user.click(button('Pauli X'))
    await user.click(button('wire q1 column 0'))
    const shown = within(python()).getByLabelText('Python code for this circuit').textContent
    await user.click(within(python()).getByRole('button', { name: 'Export' }))
    expect(downloads).toHaveLength(1)
    expect(downloads[0].name).toBe('circuit.py')
    expect(downloads[0].type).toBe('text/x-python')
    expect(await downloads[0].text).toBe(shown)
    expect(shown).toContain('qc.x(1)')
  })

  test('it can float and dock like the other panels', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await user.click(button('Detach Python'))
    expect(python().className).toContain('float')
    await user.click(button('Dock Python'))
    expect(python().className).not.toContain('float')
  })
})

describe('Gates is short by default so State and Results run along the bottom', () => {
  const lower = () => document.querySelector<HTMLElement>('.lower')!

  test('the wide layout is the default, is saved, and bad values fall back', () => {
    expect(defaultLayout().wide).toBe(true)
    expect(parseLayout(JSON.stringify({ ...defaultLayout(), wide: false })).wide).toBe(false)
    expect(parseLayout(JSON.stringify({ gates: 128, tools: 290, state: null, lower: 270, floating: {} })).wide).toBe(true)
    expect(parseLayout(JSON.stringify({ ...defaultLayout(), wide: 'yes' }))).toEqual(defaultLayout())
  })

  test('State and Results span from the left edge at first', () => {
    render(<App runner={direct} />)
    expect(lower().style.gridColumn).toBe('1 / span 3')
    expect(screen.queryByRole('separator', { name: 'Shorten the Gates panel' })).toBeNull()
  })

  test('pressing Down on the bar above State puts Gates back to full height, and the grip shortens it again; Reset layout restores the default', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    screen.getByRole('separator', { name: 'Resize the state and results row' }).focus()
    await user.keyboard('{ArrowDown>14/}')
    expect(lower().style.gridColumn).toBe('3')
    expect(JSON.parse(localStorage.getItem('qclearn-layout')!).wide).toBe(false)
    screen.getByRole('separator', { name: 'Shorten the Gates panel' }).focus()
    await user.keyboard('{ArrowUp}')
    expect(lower().style.gridColumn).toBe('1 / span 3')
    screen.getByRole('separator', { name: 'Resize the state and results row' }).focus()
    await user.keyboard('{ArrowDown>14/}')
    await user.click(button('Reset layout'))
    expect(lower().style.gridColumn).toBe('1 / span 3')
  })
})
