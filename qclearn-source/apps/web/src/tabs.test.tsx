// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import { cleanName, defaultName, restoreTabs, saveTabs } from './tabs.ts'
import { emptyDoc } from './document.ts'

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const tab = (name: string) => screen.getByRole('tab', { name })

describe('circuit tabs', () => {
  test('there is one tab to begin with, and New opens another with the next default name', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(tab('Circuit 1')).toHaveAttribute('aria-selected', 'true')
    await user.click(button('New circuit'))
    expect(tab('Circuit 2')).toHaveAttribute('aria-selected', 'true')
    expect(tab('Circuit 1')).toHaveAttribute('aria-selected', 'false')
    await user.click(screen.getAllByRole('button', { name: 'New' })[0])
    expect(tab('Circuit 3')).toBeInTheDocument()
  })

  test('each tab keeps its own gates', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(button('Hadamard'))
    await user.click(button('wire q0 column 0'))
    expect(button('H gate on q0')).toBeInTheDocument()
    await user.click(button('New circuit'))
    expect(screen.queryByRole('button', { name: 'H gate on q0' })).toBeNull()
    await user.click(tab('Circuit 1'))
    expect(button('H gate on q0')).toBeInTheDocument()
  })

  test('double-clicking a tab renames it; Escape cancels and an empty name is ignored', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.dblClick(tab('Circuit 1'))
    await user.clear(screen.getByLabelText('Circuit name'))
    await user.type(screen.getByLabelText('Circuit name'), 'Bell pair{Enter}')
    expect(tab('Bell pair')).toBeInTheDocument()
    await user.dblClick(tab('Bell pair'))
    await user.type(screen.getByLabelText('Circuit name'), ' x{Escape}')
    expect(tab('Bell pair')).toBeInTheDocument()
    await user.dblClick(tab('Bell pair'))
    await user.clear(screen.getByLabelText('Circuit name'))
    await user.keyboard('{Enter}')
    expect(tab('Bell pair')).toBeInTheDocument()
  })

  test('Save uses the tab name for the file', async () => {
    const user = userEvent.setup()
    const names: string[] = []
    URL.createObjectURL = () => 'blob:x'
    URL.revokeObjectURL = () => {}
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download)
    })
    render(<App />)
    await user.dblClick(tab('Circuit 1'))
    await user.clear(screen.getByLabelText('Circuit name'))
    await user.type(screen.getByLabelText('Circuit name'), 'My / circuit{Enter}')
    await user.click(button('Save'))
    expect(names).toEqual(['My circuit.qclearn.json'])
  })

  test('closing asks first when the circuit has gates, and the last tab cannot be closed', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(screen.queryByRole('button', { name: /^Close/ })).toBeNull()
    await user.click(button('Hadamard'))
    await user.click(button('wire q0 column 0'))
    await user.click(button('New circuit'))
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await user.click(tab('Circuit 1'))
    await user.click(button('Close Circuit 1'))
    expect(confirm).toHaveBeenCalled()
    expect(tab('Circuit 1')).toBeInTheDocument()
    confirm.mockReturnValue(true)
    await user.click(button('Close Circuit 1'))
    expect(screen.queryByRole('tab', { name: 'Circuit 1' })).toBeNull()
    expect(tab('Circuit 2')).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('button', { name: /^Close/ })).toBeNull()
  })

  test('the open tabs come back after a reload', async () => {
    const user = userEvent.setup()
    const first = render(<App />)
    await user.dblClick(tab('Circuit 1'))
    await user.clear(screen.getByLabelText('Circuit name'))
    await user.type(screen.getByLabelText('Circuit name'), 'Alpha{Enter}')
    await user.click(button('New circuit'))
    first.unmount()
    render(<App />)
    expect(tab('Alpha')).toBeInTheDocument()
    expect(tab('Circuit 1')).toHaveAttribute('aria-selected', 'true')
  })
})

describe('tab helpers', () => {
  test('default names fill the first free number', () => {
    expect(defaultName([])).toBe('Circuit 1')
    expect(defaultName(['Circuit 1', 'Circuit 3'])).toBe('Circuit 2')
  })
  test('names are cleaned for files, and never empty', () => {
    expect(cleanName('  a/b:c  d ', 'x')).toBe('abc d')
    expect(cleanName('///', 'x')).toBe('x')
  })
  test('saved tabs round-trip, and damaged ones are dropped', () => {
    const text = saveTabs([{ name: 'A', doc: emptyDoc() }, { name: 'B', doc: emptyDoc() }], 1)
    expect(restoreTabs(text)?.tabs.map(t => t.name)).toEqual(['A', 'B'])
    expect(restoreTabs(text)?.active).toBe(1)
    const bad = JSON.stringify({ active: 0, tabs: [{ name: 'A', doc: 'nope' }, { name: 'B', doc: JSON.parse(text).tabs[0].doc }] })
    expect(restoreTabs(bad)?.tabs.map(t => t.name)).toEqual(['B'])
    expect(restoreTabs('garbage')).toBeNull()
  })
})
