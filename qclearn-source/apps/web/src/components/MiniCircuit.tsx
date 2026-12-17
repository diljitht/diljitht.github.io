import type { Doc } from '../document.ts'
import { gateInfo } from '../help.ts'

const W = 46
const H = 42
const PAD = 30
/** Row height of a classical wire. */
const CH = 26
/** Links to different classical wires leave a measure at slightly different places. */
const shift = (clbit: number) => [0, 6, -6, 12][clbit % 4]

/** A small drawing of a circuit. Columns before `done` are the gates already applied; the one just applied is marked. */
export function MiniCircuit({ doc, done, label }: { doc: Doc; done: number; label: string }) {
  const columns = Math.max(1, ...doc.items.map(i => i.column + 1))
  const width = PAD + columns * W + 8
  const y = (wire: number) => 20 + wire * H
  // Classical wires sit below the qubit wires.
  const cy = (clbit: number) => y(doc.qubits - 1) + H / 2 + 6 + clbit * CH
  const height = (doc.clbits ? cy(doc.clbits - 1) : y(doc.qubits - 1)) + 18
  const x = (column: number) => PAD + column * W + W / 2
  return (
    <svg className="mini" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label}>
      {done > 0 && <rect className="mini-now" x={PAD + (done - 1) * W + 2} y={3} width={W - 4} height={height - 6} rx={7} />}
      {Array.from({ length: doc.qubits }, (_, w) => (
        <g key={w}>
          <text x={2} y={y(w) + 4} className="mini-label">q{subscript(w)}</text>
          <line x1={PAD} x2={width - 4} y1={y(w)} y2={y(w)} className="mini-wire" />
        </g>
      ))}
      {Array.from({ length: doc.clbits }, (_, c) => (
        <g key={`c${c}`}>
          <text x={2} y={cy(c) + 4} className="mini-label">c{subscript(c)}</text>
          <line x1={PAD} x2={width - 4} y1={cy(c) - 1.8} y2={cy(c) - 1.8} className="mini-cwire" />
          <line x1={PAD} x2={width - 4} y1={cy(c) + 1.8} y2={cy(c) + 1.8} className="mini-cwire" />
        </g>
      ))}
      {doc.items.map(item => {
        const { symbol, controls } = gateInfo(item.name)
        const cx = x(item.column)
        const low = Math.min(...item.wires)
        const high = Math.max(...item.wires)
        if (item.name === 'barrier')
          return <line key={item.id} x1={cx} x2={cx} y1={y(low) - 17} y2={y(high) + 17} className="mini-barrier" />
        const classical = item.name === 'measure' && item.clbit !== undefined && item.clbit < doc.clbits ? cy(item.clbit) : null
        const angle = item.params.length ? `${symbol}(${Number((item.params[0] / Math.PI).toFixed(3))}π)` : null
        return (
          <g key={item.id} className={`mini-gate family-${gateInfo(item.name).family}`}>
            {item.wires.length > 1 && <line x1={cx} x2={cx} y1={y(low)} y2={y(high)} className="mini-link" />}
            {classical !== null && (
              <>
                <line x1={cx + shift(item.clbit!) - 1.8} x2={cx + shift(item.clbit!) - 1.8} y1={y(low) + 11} y2={classical - 5} className="mini-cwire" />
                <line x1={cx + shift(item.clbit!) + 1.8} x2={cx + shift(item.clbit!) + 1.8} y1={y(low) + 11} y2={classical - 5} className="mini-cwire" />
                <path d={`M ${cx + shift(item.clbit!) - 5} ${classical - 6} L ${cx + shift(item.clbit!) + 5} ${classical - 6} L ${cx + shift(item.clbit!)} ${classical + 1} Z`} className="mini-arrow" />
              </>
            )}
            {item.wires.map((wire, index) => {
              const cy0 = y(wire)
              // The standard symbols: a dot for a control (and for both ends of CZ), a circled plus for the target of CX and CCX,
              // a cross on each wire of a swap, a meter for a measure, and a labelled box for everything else.
              if (index < controls || item.name === 'cz') return <circle key={wire} cx={cx} cy={cy0} r={5} className="mini-dot" />
              if (item.name === 'cx' || item.name === 'ccx')
                return (
                  <g key={wire} className="mini-target">
                    <circle cx={cx} cy={cy0} r={10} />
                    <line x1={cx - 10} x2={cx + 10} y1={cy0} y2={cy0} />
                    <line x1={cx} x2={cx} y1={cy0 - 10} y2={cy0 + 10} />
                  </g>
                )
              if (item.name === 'swap')
                return (
                  <g key={wire} className="mini-cross">
                    <line x1={cx - 6} x2={cx + 6} y1={cy0 - 6} y2={cy0 + 6} />
                    <line x1={cx - 6} x2={cx + 6} y1={cy0 + 6} y2={cy0 - 6} />
                  </g>
                )
              return (
                <g key={wire}>
                  <rect x={cx - 16} y={cy0 - 13} width={32} height={26} rx={5} className="mini-box" />
                  {item.name === 'measure' ? (
                    <g className="mini-meter">
                      <path d={`M ${cx - 9} ${cy0 + 6} A 9 9 0 0 1 ${cx + 9} ${cy0 + 6}`} />
                      <line x1={cx} x2={cx + 6} y1={cy0 + 6} y2={cy0 - 6} />
                    </g>
                  ) : (
                    <text x={cx} y={cy0 + 4} textAnchor="middle" className="mini-text">{symbol}</text>
                  )}
                  {angle && <title>{angle}</title>}
                </g>
              )
            })}
          </g>
        )
      })}
    </svg>
  )
}

/** A digit string as subscript characters, since SVG text cannot hold typeset maths: q₀, q₁, … */
const subscript = (n: number) => String(n).replace(/\d/g, d => String.fromCharCode(0x2080 + Number(d)))
