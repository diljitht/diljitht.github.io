import { useState } from 'react'
import { qsphere } from '../state.ts'
import type { Complex } from 'qclearn'

const SIZE = 240
const R = 96
const C = SIZE / 2

/** Phase colours: 0 is red, a quarter turn yellow-green, a half turn cyan, three quarters blue-violet. */
export const hueColour = (hue: number) => `hsl(${hue.toFixed(1)} 75% 48%)`

export function QSphere({ state, qubits }: { state: Complex[]; qubits: number }) {
  const [tilt, setTilt] = useState(28)
  const t = (tilt * Math.PI) / 180
  const points = qsphere(state, qubits)
    .map(p => ({ ...p, sx: C + R * p.x, sy: C - R * (p.z * Math.cos(t) - p.y * Math.sin(t)), depth: p.y * Math.cos(t) + p.z * Math.sin(t) }))
    .sort((a, b) => a.depth - b.depth)
  const label = points.map(p => `${p.bits}: ${(p.probability * 100).toFixed(1)} percent`).join('; ')
  return (
    <figure className="qsphere">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`Q-sphere. ${label}`}>
        <circle cx={C} cy={C} r={R} className="sphere-edge" />
        <ellipse cx={C} cy={C} rx={R} ry={R * Math.sin(t)} className="sphere-ring" />
        <line x1={C} y1={C - R * Math.cos(t)} x2={C} y2={C + R * Math.cos(t)} className="sphere-ring" />
        <text x={C} y={14} textAnchor="middle" className="sphere-label">|{'0'.repeat(qubits)}⟩</text>
        <text x={C} y={SIZE - 4} textAnchor="middle" className="sphere-label">|{'1'.repeat(qubits)}⟩</text>
        {points.map(p => (
          <g key={p.bits} data-bits={p.bits} className="sphere-dot">
            <line x1={C} y1={C} x2={p.sx} y2={p.sy} stroke={hueColour(p.hue)} strokeOpacity="0.35" />
            <circle cx={p.sx} cy={p.sy} r={p.radius} fill={hueColour(p.hue)} stroke="var(--paper)" strokeWidth="1.5">
              <title>{`|${p.bits}⟩  ${(p.probability * 100).toFixed(1)}%  phase ${(p.hue / 180).toFixed(2)}π`}</title>
            </circle>
          </g>
        ))}
      </svg>
      <figcaption>
        <label>
          Tilt
          <input type="range" min={0} max={70} value={tilt} onChange={e => setTilt(Number(e.target.value))} />
        </label>
        <span className="phase-key">
          <span className="wheel" aria-hidden="true" />
          <span>Colour is the phase: red 0, green π/2, cyan π, violet 3π/2. Size is the probability.</span>
        </span>
      </figcaption>
    </figure>
  )
}
