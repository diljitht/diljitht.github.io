import { Prose } from './Prose.tsx'
import { useState } from 'react'
import { paramNames, type Placement } from '../document.ts'
import { gateInfo, tileLabel } from '../help.ts'

type Props = {
  item: Placement | undefined
  armed: string | null
  qubits: number
  clbits: number
  onClbit: (clbit: number) => void
  onWire: (index: number, wire: number) => void
  onParam: (index: number, angle: number) => void
  onRemove: () => void
}

function roles(name: string, count: number): string[] {
  const { controls } = gateInfo(name)
  const targets = count - controls
  return [
    ...Array.from({ length: controls }, (_, i) => (controls > 1 ? `Control ${i + 1}` : 'Control')),
    ...Array.from({ length: targets }, (_, i) => (targets > 1 ? `Target ${i + 1}` : controls ? 'Target' : 'Wire')),
  ]
}

const NUMBER = /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i

/** One angle, typed as a number of half-turns (× π). */
function AngleField({ id, param, value, onCommit }: { id: string; param: string; value: number; onCommit: (angle: number) => void }) {
  const shown = String(Number((value / Math.PI).toFixed(6)))
  const [error, setError] = useState('')
  const commit = (text: string) => {
    if (text.trim() === '' || text === shown) return setError('')
    if (!NUMBER.test(text)) return setError('Type a number, such as 0.5 for a quarter turn.')
    setError('')
    onCommit(Number(text) * Math.PI)
  }
  return (
    <>
      <label key={`${id}:${param}:${shown}`}>
        {param} (× π)
        <input
          type="text"
          inputMode="decimal"
          defaultValue={shown}
          onBlur={e => commit(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && commit(e.currentTarget.value)}
        />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  )
}

export function Inspector({ item, armed, qubits, clbits, onClbit, onWire, onParam, onRemove }: Props) {
  const name = item?.name ?? armed
  if (!name)
    return (
      <section className="inspector" aria-label="Gate details">
        <h2>Gate details</h2>
        <p>Pick a gate to see what it does.</p>
      </section>
    )
  const info = gateInfo(name)
  return (
    <section className="inspector" aria-label="Gate details">
      <h2>{info.title}</h2>
      <Prose text={info.text} />
      {item && (
        <>
          {item.params.length > 0 && <p className="preview">{tileLabel(item.name, item.params)}</p>}
          {item.name !== 'barrier' &&
            roles(item.name, item.wires.length).map((role, index) => (
              <label key={role}>
                {role}
                <select aria-label={role} value={item.wires[index]} onChange={e => onWire(index, Number(e.target.value))}>
                  {Array.from({ length: qubits }, (_, w) => <option key={w} value={w}>{w}</option>)}
                </select>
              </label>
            ))}
          {item.name === 'measure' && item.clbit !== undefined && (
            <label>
              Store result in
              <select aria-label="Store result in" value={item.clbit} onChange={e => onClbit(Number(e.target.value))}>
                {Array.from({ length: clbits }, (_, c) => <option key={c} value={c}>c{c}</option>)}
              </select>
            </label>
          )}
          {paramNames(item.name).map((param, index) => (
            <AngleField key={param} id={item.id} param={param} value={item.params[index]} onCommit={angle => onParam(index, angle)} />
          ))}
          <button type="button" onClick={onRemove}>Delete gate</button>
        </>
      )}
    </section>
  )
}
