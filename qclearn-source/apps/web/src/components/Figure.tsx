import { useEffect, useMemo, useRef, useState } from 'react'
import type { Doc } from '../document.ts'
import { typeset } from '../math.ts'
import { Tex } from './Prose.tsx'
import { diracLatex, diracText, stateAt, stopColumn } from '../state.ts'
import { MiniCircuit } from './MiniCircuit.tsx'
import { QSphere } from './QSphere.tsx'

const STEP_MS = 900
const SHOWN_CHANCES = 8

type Props = { doc: Doc; caption: string; onOpen: (doc: Doc) => void }

/** A circuit you can step through: after each column it shows the exact state as a sum and on the Q-sphere. */
export function Figure({ doc, caption, onOpen }: Props) {
  const stop = stopColumn(doc)
  const steps = stop ?? Math.max(0, ...doc.items.map(i => i.column + 1))
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const at = useMemo(() => stateAt(doc, step), [doc, step])
  const latex = at.state ? diracLatex(at.state, doc.qubits).latex : null
  const plain = at.state ? diracText(at.state, doc.qubits) : null
  /** The states with any chance, most likely first. */
  const chances = useMemo(
    () =>
      (at.state ?? [])
        .map((z, i) => [i.toString(2).padStart(doc.qubits, '0'), z.re * z.re + z.im * z.im] as const)
        .filter(([, p]) => p > 1e-9)
        .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)),
    [at.state, doc.qubits],
  )
  const math = useRef<HTMLDivElement>(null)
  const [typesetDone, setTypesetDone] = useState(false)

  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => setStep(s => s + 1), STEP_MS)
    return () => clearInterval(timer)
  }, [playing])
  useEffect(() => {
    if (step >= steps && playing) setPlaying(false)
  }, [step, steps, playing])

  useEffect(() => {
    const target = math.current
    if (!target || !latex) return
    let current = true
    target.replaceChildren()
    setTypesetDone(false)
    void typeset(latex).then(node => {
      if (current && node) {
        target.replaceChildren(node)
        setTypesetDone(true)
      }
    })
    return () => {
      current = false
    }
  }, [latex])

  const play = () => {
    if (step >= steps) setStep(0)
    setPlaying(true)
  }
  const where = step === 0 ? 'At the start' : `After column ${step}`
  return (
    <figure className="figure">
      <div className="figure-circuit">
        <MiniCircuit doc={doc} done={step} label={`Circuit of ${doc.qubits} qubit${doc.qubits === 1 ? '' : 's'} and ${doc.items.length} gates, ${step} of ${steps} columns applied`} />
      </div>
      <div className="figure-controls">
        {playing ? (
          <button type="button" onClick={() => setPlaying(false)}>Pause</button>
        ) : (
          <button type="button" onClick={play}>Play</button>
        )}
        <input type="range" min={0} max={steps} value={Math.min(step, steps)} aria-label="Step" onChange={e => { setPlaying(false); setStep(Number(e.target.value)) }} />
        <span className="figure-where">{where}</span>
        <button type="button" onClick={() => onOpen(doc)}>Open in editor</button>
      </div>
      {stop !== null && <p role="status" className="note">The steps stop before the first measure, because a measurement result is random.</p>}
      {at.state && plain && (
        <div className="figure-state">
          <div className="figure-sum">
            <h4>State {where.toLowerCase()}</h4>
            <div ref={math} className="dirac-math" aria-hidden="true" />
            <p className={typesetDone ? 'dirac-text sr-only' : 'dirac-text'} data-testid="dirac-text">{plain.text}</p>
            {plain.hidden > 0 && <p className="note">{plain.hidden} more terms are not shown.</p>}
            <ul className="figure-probs" aria-label="Probability of each state">
              {chances.slice(0, SHOWN_CHANCES).map(([bits, p]) => (
                <li key={bits}>
                  <span className="ket"><Tex latex={`\\lvert ${bits}\\rangle`} plain={`|${bits}⟩`} /></span>
                  <span className="bar"><i style={{ width: `${100 * p}%` }} /></span>
                  <span className="percent">{(100 * p).toFixed(1)}%</span>
                </li>
              ))}
            </ul>
            {chances.length > SHOWN_CHANCES && <p className="note">and {chances.length - SHOWN_CHANCES} more states with a smaller chance.</p>}
          </div>
          <QSphere state={at.state} qubits={doc.qubits} />
        </div>
      )}
      <figcaption>{caption}</figcaption>
    </figure>
  )
}
