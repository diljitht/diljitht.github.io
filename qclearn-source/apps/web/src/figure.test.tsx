// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { Figure } from './components/Figure.tsx'
import { EXAMPLES } from './examples.ts'

vi.mock('./math.ts', () => ({ typeset: async () => null }))
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})
const bell = EXAMPLES.find(e => e.id === 'entangled-pair')!.doc
const teleport = EXAMPLES.find(e => e.id === 'teleportation')!.doc
const slider = () => screen.getByRole('slider', { name: /step/i }) as HTMLInputElement
const text = () => screen.getByTestId('dirac-text').textContent

describe('Figure', () => {
  test('step 0 is |00⟩ and the last step of a Bell pair is the entangled state', () => {
    render(<Figure doc={bell} caption="A Bell pair" onOpen={() => {}} />)
    expect(text()).toBe('|00⟩')
    fireEvent.change(slider(), { target: { value: slider().max } })
    expect(text()).toBe('0.707|00⟩ + 0.707|11⟩')
    expect(screen.getByText('A Bell pair')).toBeInTheDocument()
  })

  test('Play moves one step at a time and stops at the end; nothing plays by itself', () => {
    render(<Figure doc={bell} caption="c" onOpen={() => {}} />)
    act(() => void vi.advanceTimersByTime(5000))
    expect(slider().value).toBe('0')
    fireEvent.click(screen.getByRole('button', { name: /play/i }))
    act(() => void vi.advanceTimersByTime(900))
    expect(slider().value).toBe('1')
    act(() => void vi.advanceTimersByTime(5000))
    expect(slider().value).toBe(slider().max)
    expect(screen.getByRole('button', { name: /play/i })).toBeInTheDocument()
  })

  test('Pause stops it where it is', () => {
    render(<Figure doc={bell} caption="c" onOpen={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /play/i }))
    act(() => void vi.advanceTimersByTime(900))
    fireEvent.click(screen.getByRole('button', { name: /pause/i }))
    act(() => void vi.advanceTimersByTime(5000))
    expect(slider().value).toBe('1')
  })

  test('a circuit that ends in a measure stops before it and says why', () => {
    render(<Figure doc={teleport} caption="c" onOpen={() => {}} />)
    expect(screen.getByRole('status')).toHaveTextContent(/before the (first )?measure/i)
    const lastGateColumn = Math.max(...teleport.items.filter(i => i.name !== 'measure').map(i => i.column))
    expect(Number(slider().max)).toBe(lastGateColumn + 1)
  })

  test('Open in editor hands over the circuit', () => {
    const onOpen = vi.fn()
    render(<Figure doc={bell} caption="c" onOpen={onOpen} />)
    fireEvent.click(screen.getByRole('button', { name: /open in editor/i }))
    expect(onOpen).toHaveBeenCalledWith(bell)
  })

  test('the circuit drawing marks the current column and has a text description', () => {
    render(<Figure doc={bell} caption="c" onOpen={() => {}} />)
    expect(screen.getByRole('img', { name: /circuit/i })).toBeInTheDocument()
    fireEvent.change(slider(), { target: { value: '1' } })
    expect(document.querySelector('.mini-now')).not.toBeNull()
  })
})
