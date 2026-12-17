// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import { emptyDoc, place, type Doc } from './document.ts'
import { EXAMPLES } from './examples.ts'
import { execute, type RunResult } from './execute.ts'
import { parse, serialize } from './files.ts'
import type { Runner } from './runner.ts'

const downloads: { name: string; text: Promise<string> }[] = []
beforeEach(() => {
  localStorage.clear()
  downloads.length = 0
  let blob: Blob
  URL.createObjectURL = vi.fn((b: Blob) => ((blob = b), 'blob:x')) as typeof URL.createObjectURL
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push({ name: this.download, text: blob.text() })
  })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const counts: RunResult = { counts: { '00': 500, '11': 524 }, probabilities: null, note: null, autoMeasured: true }

/** A runner whose runs finish only when the test says so. */
function fakeRunner() {
  const pending: { resolve: (r: RunResult) => void; reject: (e: Error) => void }[] = []
  const runner: Runner = {
    run: vi.fn(() => new Promise<RunResult>((resolve, reject) => pending.push({ resolve, reject }))),
    cancel: vi.fn(() => pending.splice(0).forEach(p => p.reject(new Error('cancelled')))),
  }
  return { runner, pending }
}

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const results = () => screen.getByRole('region', { name: 'Results' })

async function setup() {
  const user = userEvent.setup()
  const fake = fakeRunner()
  render(<App runner={fake.runner} />)
  return { user, ...fake }
}
async function addH(user: ReturnType<typeof userEvent.setup>, column = 0) {
  await user.click(button('Hadamard'))
  await user.click(button(`wire q0 column ${column}`))
}

describe('running', () => {
  test('shows counts and the bit order', async () => {
    const { user, pending } = await setup()
    await user.click(button('Run'))
    await act(async () => pending[0].resolve(counts))
    expect(results()).toHaveTextContent('00')
    expect(results()).toHaveTextContent('524')
    expect(results()).toHaveTextContent('rightmost bit is q0')
    expect(results()).toHaveTextContent('No measure gates, so every qubit was measured at the end.')
  })

  test('an edit hides the old results, and a late result is not shown as current', async () => {
    const { user, pending } = await setup()
    await user.click(button('Run'))
    await addH(user)
    await act(async () => pending[0].resolve(counts))
    expect(results()).toHaveTextContent('Run again to see results')
    expect(results()).not.toHaveTextContent('524')
  })

  test('Cancel stops a run and Run works again', async () => {
    const { user, runner } = await setup()
    await user.click(button('Run'))
    await user.click(button('Cancel'))
    expect(runner.cancel).toHaveBeenCalled()
    await user.click(button('Run'))
    expect(runner.run).toHaveBeenCalledTimes(2)
  })

  test('a failed run says what happened', async () => {
    const { user, pending } = await setup()
    await user.click(button('Run'))
    await act(async () => pending[0].reject(new Error('ran out of memory')))
    expect(results()).toHaveTextContent('ran out of memory')
    expect(button('Run')).toBeEnabled()
  })

  test('the shot count is checked', async () => {
    const { user } = await setup()
    await user.clear(screen.getByLabelText('Shots'))
    await user.type(screen.getByLabelText('Shots'), '0')
    expect(button('Run')).toBeDisabled()
  })
})

describe('code and files', () => {
  test('save then open gives the same circuit', async () => {
    const { user } = await setup()
    await addH(user)
    await user.click(button('Save'))
    expect(downloads[0].name).toBe('Circuit 1.qclearn.json')
    const saved = await downloads[0].text
    await user.click(button('Undo'))
    await user.upload(screen.getByLabelText('Open a saved circuit'), new File([saved], 'c.qclearn.json'))
    await waitFor(() => expect(button('H gate on q0')).toBeInTheDocument())
  })

  test('a bad file is reported and the circuit stays', async () => {
    const { user } = await setup()
    await addH(user)
    await user.upload(screen.getByLabelText('Open a saved circuit'), new File(['nope'], 'bad.qclearn.json'))
    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Message' })).toHaveTextContent("That file isn't a valid QCLearn circuit."),
    )
    expect(button('H gate on q0')).toBeInTheDocument()
  })

  test('an example loads and can be undone', async () => {
    const { user } = await setup()
    await user.selectOptions(screen.getByLabelText('Examples'), 'Entangled pair')
    expect(button('CX gate on q0, q1')).toBeInTheDocument()
    await user.click(button('Undo'))
    expect(screen.queryByRole('button', { name: 'CX gate on q0, q1' })).toBeNull()
  })

  test('a reload keeps the circuit', async () => {
    const { user } = await setup()
    await addH(user)
    cleanup()
    render(<App runner={fakeRunner().runner} />)
    expect(button('H gate on q0')).toBeInTheDocument()
  })

  test('says it is not affiliated with IBM', async () => {
    await setup()
    expect(screen.getByText('Compatible with Qiskit. Not affiliated with or endorsed by IBM.')).toBeInTheDocument()
  })
})

describe('execute', () => {
  const build = (...steps: [string, number, number][]): Doc =>
    steps.reduce((d, [name, wire, column]) => place(d, name, wire, column), emptyDoc())

  test('runs a Bell circuit and gives probabilities', () => {
    const r = execute(build(['h', 0, 0], ['cx', 0, 1]), 200)
    expect(Object.keys(r.counts).every(k => k === '00' || k === '11')).toBe(true)
    expect(r.probabilities!['00']).toBeCloseTo(0.5)
    expect(r.probabilities!['11']).toBeCloseTo(0.5)
    expect([r.autoMeasured, r.note]).toEqual([true, null])
  })

  test('a gate after a measure means no probabilities', () => {
    const r = execute(build(['h', 0, 0], ['measure', 0, 1], ['h', 0, 2]), 20)
    expect(r.probabilities).toBeNull()
    expect(r.note).toMatch(/measure/i)
  })

  test('every example is a valid circuit', () => {
    expect(EXAMPLES.map(e => e.name)).toEqual(['Superposition', 'Entangled pair', 'Three-way entanglement (GHZ)', 'Interference', 'Quantum teleportation', "Grover's search (2 qubits)", "Grover's search (3 qubits)", "Shor's algorithm: factoring 15"])
    for (const e of EXAMPLES) {
      expect(parse(serialize(e.doc))).toEqual(e.doc)
      expect(e.about).toBeTruthy()
    }
  })
})
