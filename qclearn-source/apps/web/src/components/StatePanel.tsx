import { useEffect, useMemo, useRef } from 'react'
import type { Doc } from '../document.ts'
import { typeset } from '../math.ts'
import { diracLatex, diracText, stateAt } from '../state.ts'
import { QSphere } from './QSphere.tsx'

type Props = { doc: Doc; column: number; onClose: () => void }

/** The state at the probe: Dirac notation (typeset when MathJax loads, plain text always) and a Q-sphere. */
export function StatePanel({ doc, column, onClose }: Props) {
  const at = useMemo(() => stateAt(doc, column), [doc, column])
  const latex = at.state ? diracLatex(at.state, doc.qubits) : null
  const plain = at.state ? diracText(at.state, doc.qubits) : null
  const math = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const target = math.current
    if (!target || !latex) return
    let current = true
    target.replaceChildren()
    void typeset(latex.latex).then(node => {
      if (current && node) target.replaceChildren(node)
    })
    return () => {
      current = false
    }
  }, [latex?.latex])

  const shownAt = at.limit === null ? column : Math.min(column, at.limit)
  const where = shownAt === 0 ? 'at the start' : `after column ${shownAt - 1}`
  return (
    <section className="state-panel" aria-label="State at the probe">
      <header>
        <h2>State {where}</h2>
        <button type="button" onClick={onClose}>Hide state</button>
      </header>
      {at.note && <p role="status" className="note">{at.note}</p>}
      {at.state && plain && latex ? (
        <div className="state-body">
          <div>
            <div ref={math} className="dirac-math" aria-hidden="true" />
            <p className="dirac-text" data-testid="dirac-text">{plain.text}</p>
            {plain.hidden > 0 && <p className="note">{plain.hidden} more terms are not shown.</p>}
          </div>
          <QSphere state={at.state} qubits={doc.qubits} />
        </div>
      ) : (
        <p className="note">The state is not shown for this circuit.</p>
      )}
    </section>
  )
}
