import { describe, expect, test } from 'vitest'
import { hashFor, parseHash, splitMath } from './learn.ts'

describe('the address hash', () => {
  test.each([
    ['', { view: 'editor', lessonId: null }],
    ['#', { view: 'editor', lessonId: null }],
    ['#editor', { view: 'editor', lessonId: null }],
    ['#learn', { view: 'learn', lessonId: null }],
    ['#learn/', { view: 'learn', lessonId: null }],
    ['#learn/superposition', { view: 'learn', lessonId: 'superposition' }],
    ['#learn/ex-grover-2', { view: 'learn', lessonId: 'ex-grover-2' }],
  ])('%s', (hash, expected) => expect(parseHash(hash)).toEqual(expected))

  test.each(['#<script>alert(1)</script>', '#learn/<b>x</b>', '#learn/a b', '#learn/../x', '#learn/' + 'a'.repeat(100), '#nonsense'])('%s never becomes a lesson id', hash => {
    const { lessonId } = parseHash(hash)
    expect(lessonId).toBeNull()
  })

  test('hashFor writes what parseHash reads', () => {
    expect(hashFor('editor', null)).toBe('#editor')
    expect(hashFor('learn', null)).toBe('#learn')
    expect(parseHash(hashFor('learn', 'gates'))).toEqual({ view: 'learn', lessonId: 'gates' })
  })
})

describe('splitMath', () => {
  test('separates text from $maths$ and keeps HTML-looking text as text', () => {
    expect(splitMath('A qubit is $|\\psi\\rangle$ in <b>ℂ²</b>.')).toEqual([
      { text: 'A qubit is ' }, { math: '|\\psi\\rangle' }, { text: ' in <b>ℂ²</b>.' },
    ])
  })
  test('plain text, an escaped dollar and an unmatched dollar stay as text', () => {
    expect(splitMath('no maths')).toEqual([{ text: 'no maths' }])
    expect(splitMath('costs \\$5')).toEqual([{ text: 'costs $5' }])
    expect(splitMath('a $ b')).toEqual([{ text: 'a $ b' }])
  })
})
