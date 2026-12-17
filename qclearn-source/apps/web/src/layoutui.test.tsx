// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import { execute } from './execute.ts'
import { STORE, defaultLayout, parseLayout } from './layout.ts'
import type { Runner } from './runner.ts'

vi.mock('./math.ts', () => ({ typeset: async () => null }))
const direct: Runner = { run: async (doc, shots) => execute(doc, shots), cancel: () => {} }
beforeEach(() => localStorage.clear())
afterEach(cleanup)
const group = (name: string) => screen.getByRole('group', { name })

describe('the panel layout', () => {
  test('every panel is there, and the controls are grouped where they belong', () => {
    render(<App runner={direct} />)
    for (const name of ['Gates', 'Circuit', 'State', 'Results', 'Gate']) expect(group(name)).toBeInTheDocument()
    const circuit = within(group('Circuit'))
    for (const name of ['Undo', 'Redo', 'Run']) expect(circuit.getByRole('button', { name })).toBeInTheDocument()
    expect(circuit.getByLabelText('Shots')).toBeInTheDocument()
    expect(circuit.getByRole('button', { name: 'Add wire' })).toBeInTheDocument() // beside the wire name, not in the title bar
    // Undo and Redo are not in the top bar any more.
    expect(within(document.querySelector('.topbar') as HTMLElement).queryByRole('button', { name: 'Undo' })).toBeNull()
    expect(within(document.querySelector('.topbar') as HTMLElement).getByRole('button', { name: 'Save' })).toBeInTheDocument()
  })

  test('detaching a panel keeps its contents, and Reset layout docks everything', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await user.click(screen.getByRole('button', { name: 'Detach Results' }))
    expect(group('Results').className).toContain('float')
    expect(JSON.parse(localStorage.getItem(STORE)!).floating.results).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Reset layout' }))
    expect(group('Results').className).not.toContain('float')
    expect(parseLayout(localStorage.getItem(STORE))).toEqual(defaultLayout())
  })

  test('the arrow keys resize a panel and the size is remembered, within the limits', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    const bar = screen.getByRole('separator', { name: 'Resize Gates' })
    const before = Number(bar.getAttribute('aria-valuenow'))
    bar.focus()
    await user.keyboard('{ArrowRight}')
    expect(Number(bar.getAttribute('aria-valuenow'))).toBe(before + 16)
    expect(JSON.parse(localStorage.getItem(STORE)!).gates).toBe(before + 16)
    for (let i = 0; i < 80; i++) fireEvent.keyDown(bar, { key: 'ArrowLeft' })
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(84)
  })

  test('a damaged saved layout is ignored', () => {
    localStorage.setItem(STORE, '{"gates": "wide"}')
    render(<App runner={direct} />)
    expect(Number(screen.getByRole('separator', { name: 'Resize Gates' }).getAttribute('aria-valuenow'))).toBe(defaultLayout().gates)
  })

  test('the theme button switches and remembers', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await user.click(screen.getByRole('button', { name: /^(Dark|Light)$/ }))
    const chosen = document.documentElement.dataset.theme
    expect(['light', 'dark']).toContain(chosen)
    expect(localStorage.getItem('qclearn-theme')).toBe(chosen)
  })
})
