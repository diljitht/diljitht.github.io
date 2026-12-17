/** The Learn area's data and navigation. Pure where possible, so it is easy to test. */
import { useCallback, useEffect, useState } from 'react'
import type { Doc } from './document.ts'

export type Block =
  | { p: string }
  | { h: string }
  | { math: string }
  | { list: string[] }
  | { figure: { doc: Doc; caption: string } }
export type Lesson = { id: string; title: string; summary: string; blocks: Block[] }

export type View = 'editor' | 'learn'
export type Where = { view: View; lessonId: string | null }

/** A lesson id is short and made of lower-case letters, digits and hyphens: nothing else from the address is ever used. */
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/

export function parseHash(hash: string): Where {
  const [view, id] = hash.replace(/^#/, '').split('/')
  if (view !== 'learn') return { view: 'editor', lessonId: null }
  return { view: 'learn', lessonId: id !== undefined && ID.test(id) ? id : null }
}

export const hashFor = (view: View, lessonId: string | null): string =>
  view === 'learn' ? (lessonId ? `#learn/${lessonId}` : '#learn') : '#editor'

/** The current view, kept in the address so a lesson can be linked and Back works. */
export function useView() {
  const [where, setWhere] = useState(() => parseHash(location.hash))
  useEffect(() => {
    const update = () => setWhere(parseHash(location.hash))
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])
  const go = useCallback((view: View, lessonId: string | null = null) => {
    location.hash = hashFor(view, lessonId)
  }, [])
  return { ...where, go }
}

export type Piece = { text: string } | { math: string }

/** Splits prose into text and `$maths$`. `\$` is a dollar sign, and a lone `$` stays text. */
export function splitMath(source: string): Piece[] {
  const pieces: Piece[] = []
  let text = ''
  let i = 0
  while (i < source.length) {
    const ch = source[i]
    if (ch === '\\' && source[i + 1] === '$') {
      text += '$'
      i += 2
    } else if (ch === '$') {
      let j = i + 1
      while (j < source.length && !(source[j] === '$' && source[j - 1] !== '\\')) j++
      if (j >= source.length) {
        text += source.slice(i)
        break
      }
      if (text) pieces.push({ text })
      text = ''
      pieces.push({ math: source.slice(i + 1, j) })
      i = j + 1
    } else {
      text += ch
      i++
    }
  }
  if (text) pieces.push({ text })
  return pieces
}
