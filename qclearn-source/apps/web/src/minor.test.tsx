// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import { emptyDoc, type Doc } from './document.ts'
import { serialize } from './files.ts'
import { createRunner, type Runner } from './runner.ts'

const idle: Runner = { run: () => new Promise(() => {}), cancel: () => {} }
beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** A full circuit: 1000 gates on wire q0 of 8. */
const full: Doc = {
  ...emptyDoc(),
  qubits: 8,
  items: Array.from({ length: 1000 }, (_, i) => ({ id: `${i}`, column: i, name: 'x', wires: [0], params: [] })),
}

describe('large circuits', () => {
  test('only the cells and gates near the view are drawn', () => {
    localStorage.setItem('qclearn', serialize(full))
    render(<App runner={idle} />)
    expect(document.querySelectorAll('.cell').length).toBeLessThan(8 * 80)
    expect(document.querySelectorAll('.node').length).toBeLessThan(80)
    expect(document.querySelectorAll('.cell[tabindex="0"]')).toHaveLength(1)
  })

  test('the gate limit is named', async () => {
    localStorage.setItem('qclearn', serialize(full))
    const user = userEvent.setup()
    render(<App runner={idle} />)
    await user.click(screen.getByRole('button', { name: 'Hadamard' }))
    await user.click(screen.getByRole('button', { name: 'wire q1 column 0' }))
    expect(screen.getByRole('status', { name: 'Message' })).toHaveTextContent('at most 1000 gates')
  })
})

describe('runner', () => {
  class FakeWorker {
    static all: FakeWorker[] = []
    onmessage: ((e: { data: unknown }) => void) | null = null
    onerror: (() => void) | null = null
    terminated = false
    constructor() {
      FakeWorker.all.push(this)
    }
    postMessage() {}
    terminate() {
      this.terminated = true
    }
  }
  const setup = () => {
    FakeWorker.all = []
    vi.stubGlobal('Worker', FakeWorker)
    return createRunner()
  }

  test('cancel stops the worker, and the next run gets a new one', async () => {
    const runner = setup()
    const first = runner.run(emptyDoc(), 10)
    runner.cancel()
    await expect(first).rejects.toThrow('cancelled')
    expect(FakeWorker.all[0].terminated).toBe(true)
    const second = runner.run(emptyDoc(), 10)
    FakeWorker.all[1].onmessage!({ data: { result: 'done' } })
    await expect(second).resolves.toBe('done')
  })

  test('a worker that dies or reports an error fails the run', async () => {
    const runner = setup()
    const died = runner.run(emptyDoc(), 10)
    FakeWorker.all[0].onerror!()
    await expect(died).rejects.toThrow('too large')
    const reported = runner.run(emptyDoc(), 10)
    FakeWorker.all[1].onmessage!({ data: { error: 'boom' } })
    await expect(reported).rejects.toThrow('boom')
  })
})
