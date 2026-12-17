// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { App } from './App.tsx'
import { execute } from './execute.ts'
import type { Runner } from './runner.ts'

const direct: Runner = { run: async (doc, shots) => execute(doc, shots), cancel: () => {} }
beforeEach(() => localStorage.clear())
afterEach(cleanup)
const count = (kind: 'in' | 'out') => document.querySelectorAll(`.node .port.${kind}`).length

async function place(user: ReturnType<typeof userEvent.setup>, title: string, cell: string) {
  await user.click(screen.getByRole('button', { name: title }))
  await user.click(screen.getByRole('button', { name: cell }))
}

describe('gate ports', () => {
  test('a one wire gate has one dash in and one out', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await place(user, 'Hadamard', 'wire q0 column 0')
    expect([count('in'), count('out')]).toEqual([1, 1])
  })

  test('a two wire gate has two dashes each side', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await place(user, 'Controlled NOT', 'wire q0 column 0')
    expect([count('in'), count('out')]).toEqual([2, 2])
  })

  test('a measure has an input only, and a barrier has none', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await place(user, 'Measure', 'wire q0 column 0')
    expect([count('in'), count('out')]).toEqual([1, 0])
    await place(user, 'Barrier', 'wire q1 column 2')
    expect([count('in'), count('out')]).toEqual([1, 0])
  })

  test('the dashes are hidden from screen readers', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await place(user, 'Hadamard', 'wire q0 column 0')
    expect(document.querySelector('.node .port')).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('palette ports', () => {
  const ports = (title: string, side: 'in' | 'out') =>
    screen.getByRole('button', { name: title }).querySelectorAll(`.chip-ports.${side} .port`).length
  test('each palette gate shows its inputs on the left and outputs on the right', () => {
    render(<App runner={direct} />)
    expect([ports('Hadamard', 'in'), ports('Hadamard', 'out')]).toEqual([1, 1])
    expect([ports('Controlled NOT', 'in'), ports('Controlled NOT', 'out')]).toEqual([2, 2])
    expect([ports('Measure', 'in'), ports('Measure', 'out')]).toEqual([1, 0])
    expect([ports('Barrier', 'in'), ports('Barrier', 'out')]).toEqual([0, 0])
  })
})
