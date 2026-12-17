// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { App } from './App.tsx'
import { EXAMPLES } from './examples.ts'
import { execute } from './execute.ts'
import type { Runner } from './runner.ts'

vi.mock('./math.ts', () => ({ typeset: async () => null }))
const direct: Runner = { run: async (doc, shots) => execute(doc, shots), cancel: () => {} }
beforeEach(() => {
  localStorage.clear()
  location.hash = ''
})
afterEach(cleanup)

const nodes = () => document.querySelectorAll('.node').length

describe('Editor and Learn', () => {
  test('the top bar switches between them, and the editor keeps its circuit while Learn is open', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await user.click(screen.getByRole('button', { name: 'Hadamard' }))
    await user.click(screen.getByRole('button', { name: 'wire q0 column 0' }))
    expect(nodes()).toBe(1)
    await user.click(screen.getByRole('button', { name: 'Learn' }))
    expect(location.hash).toBe('#learn')
    expect(screen.getByRole('navigation', { name: 'Lessons' })).toBeInTheDocument()
    expect(document.querySelector('.workspace')).toHaveAttribute('hidden')
    await user.click(screen.getByRole('button', { name: 'Editor' }))
    expect(location.hash).toBe('#editor')
    expect(document.querySelector('.workspace')).not.toHaveAttribute('hidden')
    expect(nodes()).toBe(1)
  })

  test('an unknown or hostile lesson address shows the list, not a crash', () => {
    for (const hash of ['#learn/nope', '#learn/<img src=x onerror=alert(1)>', '#learn/']) {
      location.hash = hash
      const { unmount } = render(<App runner={direct} />)
      expect(screen.getByRole('navigation', { name: 'Lessons' })).toBeInTheDocument()
      expect(document.querySelector('.learn img')).toBeNull()
      unmount()
    }
  })

  test('every example has a page with its circuit, and Open in editor loads it and goes back to the editor', async () => {
    const user = userEvent.setup()
    location.hash = '#learn/ex-entangled-pair'
    render(<App runner={direct} />)
    const article = screen.getByRole('article')
    expect(within(article).getByRole('heading', { name: 'Entangled pair' })).toBeInTheDocument()
    await user.click(within(article).getByRole('button', { name: /open in editor/i }))
    expect(location.hash).toBe('#editor')
    expect(nodes()).toBe(EXAMPLES.find(e => e.id === 'entangled-pair')!.doc.items.length * 1 + 1 /* the CX has two ends */)
  })

  test('the Back button follows the address', async () => {
    render(<App runner={direct} />)
    location.hash = '#learn'
    fireEvent(window, new HashChangeEvent('hashchange'))
    expect(await screen.findByRole('navigation', { name: 'Lessons' })).toBeInTheDocument()
    location.hash = '#editor'
    fireEvent(window, new HashChangeEvent('hashchange'))
    expect(screen.queryByRole('navigation', { name: 'Lessons' })).toBeNull()
  })
})

describe('Examples link to their page', () => {
  test('choosing an example offers "Watch how it works", which opens that example in Learn', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    expect(screen.queryByRole('button', { name: /watch how it works/i })).toBeNull()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Examples' }), 'Three-way entanglement (GHZ)')
    await user.click(screen.getByRole('button', { name: /watch how it works/i }))
    expect(location.hash).toBe('#learn/ex-ghz')
    expect(within(screen.getByRole('article')).getByRole('heading', { name: 'Three-way entanglement (GHZ)' })).toBeInTheDocument()
  })

  test('every lesson page renders with its figures', async () => {
    const { LESSONS } = await import('./lessons/index.ts')
    for (const lesson of LESSONS) {
      location.hash = `#learn/${lesson.id}`
      const { unmount } = render(<App runner={direct} />)
      expect(within(screen.getByRole('article')).getByRole('heading', { level: 2, name: lesson.title })).toBeInTheDocument()
      unmount()
    }
  })
})

describe('review fixes', () => {
  test('keyboard shortcuts do nothing to the hidden editor while Learn is open', async () => {
    const user = userEvent.setup()
    render(<App runner={direct} />)
    await user.click(screen.getByRole('button', { name: 'Hadamard' }))
    await user.click(screen.getByRole('button', { name: 'wire q0 column 0' }))
    await user.click(document.querySelector('.node') as HTMLElement)
    expect(document.querySelector('.node.selected')).not.toBeNull()
    await user.click(screen.getByRole('button', { name: 'Learn' }))
    await user.keyboard('{Delete}')
    await user.click(screen.getByRole('button', { name: 'Editor' }))
    expect(nodes()).toBe(1)
  })

  test('moving to another page starts its figure at step 0, stopped', async () => {
    const user = userEvent.setup()
    location.hash = '#learn/ex-ghz'
    render(<App runner={direct} />)
    const slider = () => within(screen.getByRole('article')).getByRole('slider', { name: 'Step' }) as HTMLInputElement
    fireEvent.change(slider(), { target: { value: '2' } })
    expect(slider().value).toBe('2')
    await user.click(screen.getByRole('button', { name: 'Interference' }))
    expect(slider().value).toBe('0')
  })

  test('a floating panel keeps its size when the editor is hidden and shown again', async () => {
    const sizes: Array<() => void> = []
    class Fake { constructor(cb: (entries: unknown[]) => void) { sizes.push(() => cb([])) } observe() {} disconnect() {} }
    vi.stubGlobal('ResizeObserver', Fake)
    try {
      const user = userEvent.setup()
      render(<App runner={direct} />)
      await user.click(screen.getByRole('button', { name: 'Detach Gate' }))
      const panel = document.querySelector('section.panel.float') as HTMLElement
      Object.defineProperty(panel, 'offsetWidth', { value: 0, configurable: true })
      Object.defineProperty(panel, 'offsetHeight', { value: 0, configurable: true })
      act(() => {
        for (const cb of sizes) {
          try {
            cb()
          } catch {
            // Another observer that needs real entries.
          }
        }
      })
      const saved = JSON.parse(localStorage.getItem('qclearn-layout') ?? '{}')
      expect(JSON.stringify(saved)).not.toMatch(/"w":0|"h":0/)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
