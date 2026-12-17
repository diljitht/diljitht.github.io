import { useEffect, useRef, useState } from 'react'
import { splitMath } from '../learn.ts'
import { typeset } from '../math.ts'

/** A formula typeset in place; until MathJax is ready (or if it cannot load) the plain LaTeX shows. */
export function Maths({ latex, display = false }: { latex: string; display?: boolean }) {
  const box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const target = box.current
    if (!target) return
    let current = true
    void typeset(latex, display).then(node => {
      if (current && node) target.replaceChildren(node)
    })
    return () => {
      current = false
    }
  }, [latex, display])
  return (
    <span ref={box} className={display ? 'maths display' : 'maths'} role="math" aria-label={latex}>
      <code>{latex}</code>
    </span>
  )
}

const typeset_cache = new Map<string, Node>()

/**
 * A short inline formula (a wire name, a ket) typeset with MathJax. The plain text stays in the page for screen readers and shows
 * until the typeset version is ready, or for good if MathJax cannot load.
 */
export function Tex({ latex, plain }: { latex: string; plain: string }) {
  const art = useRef<HTMLSpanElement>(null)
  const [done, setDone] = useState(() => typeset_cache.has(latex))
  useEffect(() => {
    const target = art.current
    if (!target) return
    let current = true
    const show = (node: Node) => {
      target.replaceChildren(node.cloneNode(true))
      setDone(true)
    }
    const hit = typeset_cache.get(latex)
    if (hit) show(hit)
    else
      void typeset(latex, false).then(node => {
        if (!node) return
        typeset_cache.set(latex, node)
        if (current) show(node)
      })
    return () => {
      current = false
    }
  }, [latex])
  return (
    <span className="tex">
      <span ref={art} className="tex-art" aria-hidden="true" />
      <span className={done ? 'sr-only' : undefined}>{plain}</span>
    </span>
  )
}

/** A paragraph of plain text with `$inline maths$`. It is never read as HTML. */
export function Prose({ text }: { text: string }) {
  return (
    <p>
      {splitMath(text).map((piece, i) => ('math' in piece ? <Maths key={i} latex={piece.math} /> : piece.text))}
    </p>
  )
}
