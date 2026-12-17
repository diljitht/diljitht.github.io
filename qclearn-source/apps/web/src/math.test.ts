// @vitest-environment jsdom
import { describe, expect, test, vi } from 'vitest'

describe('typeset', () => {
  test('gives null when MathJax cannot load, and tries again later', async () => {
    vi.resetModules()
    let calls = 0
    vi.doMock('mathjax/tex-svg.js', () => {
      calls++
      throw new Error('offline')
    })
    const { typeset } = await import('./math.ts')
    expect(await typeset('x')).toBeNull()
    expect(await typeset('x')).toBeNull()
    expect(calls).toBe(2)
  })
})
