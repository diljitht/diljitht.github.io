// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, test } from 'vitest'
import { Panel } from './components/Panel.tsx'
import { Splitter } from './components/Splitter.tsx'
import type { Rect } from './layout.ts'

afterEach(cleanup)

function Host() {
  const [rect, setRect] = useState<Rect | null>(null)
  const [text, setText] = useState('')
  return (
    <Panel title="Tools" floating={rect ?? undefined} onFloat={setRect}>
      <input aria-label="Name" value={text} onChange={e => setText(e.target.value)} />
    </Panel>
  )
}

describe('Panel', () => {
  test('detaching floats it, keeps what was typed, and docking puts it back', () => {
    render(<Host />)
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'flip' } })
    fireEvent.click(screen.getByRole('button', { name: 'Detach Tools' }))
    expect(screen.getByRole('group', { name: 'Tools' }).className).toContain('float')
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('flip')
    fireEvent.click(screen.getByRole('button', { name: 'Dock Tools' }))
    expect(screen.getByRole('group', { name: 'Tools' }).className).not.toContain('float')
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('flip')
  })

  test('a floating panel moves by its title bar and cannot be dragged out of sight', () => {
    render(<Host />)
    fireEvent.click(screen.getByRole('button', { name: 'Detach Tools' }))
    const title = screen.getByRole('heading', { name: 'Tools' }).parentElement!
    const box = screen.getByRole('group', { name: 'Tools' })
    const left = parseInt(box.style.left)
    fireEvent.pointerDown(title, { clientX: left + 10, clientY: 40, pointerId: 1 })
    fireEvent.pointerMove(title, { clientX: left + 110, clientY: 90, pointerId: 1 })
    expect(parseInt(box.style.left)).toBe(left + 100)
    fireEvent.pointerMove(title, { clientX: 99999, clientY: 99999, pointerId: 1 })
    expect(parseInt(box.style.left)).toBeLessThanOrEqual(innerWidth)
    expect(parseInt(box.style.top)).toBeLessThanOrEqual(innerHeight)
  })
})

describe('Splitter', () => {
  test('dragging changes the size by the distance moved, reversed when asked', () => {
    const got: number[] = []
    const { rerender } = render(<Splitter label="Resize Gates" orientation="vertical" value={100} onChange={v => got.push(v)} />)
    const bar = screen.getByRole('separator', { name: 'Resize Gates' })
    fireEvent.pointerDown(bar, { clientX: 200, pointerId: 1 })
    fireEvent.pointerMove(bar, { clientX: 250, pointerId: 1 })
    expect(got.at(-1)).toBe(150)
    rerender(<Splitter label="Resize Gates" orientation="vertical" value={100} onChange={v => got.push(v)} reverse />)
    fireEvent.pointerDown(screen.getByRole('separator'), { clientX: 200, pointerId: 1 })
    fireEvent.pointerMove(screen.getByRole('separator'), { clientX: 250, pointerId: 1 })
    expect(got.at(-1)).toBe(50)
  })

  test('arrow keys resize too, and moving without pressing does nothing', () => {
    const got: number[] = []
    render(<Splitter label="Resize" orientation="horizontal" value={200} onChange={v => got.push(v)} />)
    const bar = screen.getByRole('separator')
    fireEvent.pointerMove(bar, { clientY: 500, pointerId: 1 })
    expect(got).toEqual([])
    fireEvent.keyDown(bar, { key: 'ArrowDown' })
    fireEvent.keyDown(bar, { key: 'ArrowUp' })
    expect(got).toEqual([216, 184])
    fireEvent.keyDown(bar, { key: 'ArrowLeft' })
    expect(got).toHaveLength(2)
  })
})
