import { useDraggable } from '@dnd-kit/core'
import { PLACEABLE, arity } from '../document.ts'
import { chipSymbol, gateInfo, symbolLatex } from '../help.ts'
import { Tex } from './Prose.tsx'

type Props = { armed: string | null; onArm: (name: string | null) => void }

function Chip({ name, armed, onArm }: Props & { name: string }) {
  const info = gateInfo(name)
  // One dash per input on the left and per output on the right; a measure has no quantum output, a barrier none at all.
  const size = name === 'barrier' ? 0 : arity(name, 1)
  const outputs = name === 'measure' ? 0 : size
  const { setNodeRef, listeners } = useDraggable({ id: `palette:${name}`, data: { kind: 'palette', name } })
  return (
    <button
      ref={setNodeRef}
      {...listeners}
      type="button"
      className={`chip family-${info.family}${name === 'barrier' ? ' chip-barrier' : ''}`}
      aria-label={info.title}
      aria-pressed={armed === name}
      title={info.title}
      onClick={() => onArm(armed === name ? null : name)}
    >
      <span className="chip-ports in" aria-hidden="true">{Array.from({ length: size }, (_, i) => <i key={i} className="port" />)}</span>
      <span className="chip-ports out" aria-hidden="true">{Array.from({ length: outputs }, (_, i) => <i key={i} className="port" />)}</span>
      {symbolLatex(name) ? <Tex latex={symbolLatex(name)!} plain={chipSymbol(name)} /> : chipSymbol(name)}
    </button>
  )
}

export function Palette({ armed, onArm }: Props) {
  return (
    <nav className="palette" aria-label="Gates">
      <p>Drag a gate onto a wire, or click it and then click a spot.</p>
      <div className="chips">
        {PLACEABLE.map(n => <Chip key={n} name={n} armed={armed} onArm={onArm} />)}
      </div>
    </nav>
  )
}
