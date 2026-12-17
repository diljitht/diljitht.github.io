/** Names, symbols, colour families and plain-language help for every gate. */
export type Family = 'mix' | 'flip' | 'phase' | 'turn' | 'link' | 'read'
export type GateInfo = { title: string; symbol: string; family: Family; controls: number; text: string }

type Row = [title: string, symbol: string, family: Family, controls: number, text: string]

const GATES: Record<string, Row> = {
  h: ['Hadamard', 'H', 'mix', 0, 'Turns a definite 0 or 1 into an equal mix of 0 and 1. Apply it twice to get back where you started.'],
  x: ['Pauli X', 'X', 'flip', 0, 'The quantum NOT: swaps 0 and 1.'],
  y: ['Pauli Y', 'Y', 'flip', 0, 'Swaps 0 and 1 and also changes the phase.'],
  z: ['Pauli Z', 'Z', 'phase', 0, 'Flips the sign of the 1 part. The chances of 0 and 1 stay the same.'],
  s: ['S phase', 'S', 'phase', 0, 'A quarter turn of phase on the 1 part.'],
  t: ['T phase', 'T', 'phase', 0, 'An eighth of a turn of phase on the 1 part.'],
  rx: ['Rotate around X', 'RX', 'turn', 0, 'Turns the qubit around the X axis by the angle you choose.'],
  ry: ['Rotate around Y', 'RY', 'turn', 0, 'Turns the qubit around the Y axis by the angle you choose.'],
  rz: ['Rotate around Z', 'RZ', 'turn', 0, 'Turns the qubit around the Z axis, which changes only phase.'],
  cx: ['Controlled NOT', 'X', 'link', 1, 'Flips the target when the control is 1. After a Hadamard it entangles two qubits.'],
  cz: ['Controlled Z', 'Z', 'link', 1, 'Flips the sign when both qubits are 1.'],
  swap: ['Swap', 'SWAP', 'link', 0, 'Exchanges the states of two qubits.'],
  ccx: ['Toffoli', 'X', 'link', 2, 'Flips the target only when both controls are 1.'],
  measure: ['Measure', 'M', 'read', 0, 'Reads the qubit as 0 or 1. This ends its mix of both.'],
  reset: ['Reset', '|0⟩', 'read', 0, 'Puts the qubit back to $|0\\rangle$.'],
  barrier: ['Barrier', '┆', 'read', 0, 'A visual divider. It does not change the state.'],
}

export function gateInfo(name: string): GateInfo {
  const [title, symbol, family, controls, text] = GATES[name]
  return { title, symbol, family, controls, text }
}

/** The text on a palette chip: controlled gates get a C prefix per control so they differ from their targets. */
export function chipSymbol(name: string): string {
  const { symbol, controls } = gateInfo(name)
  return 'C'.repeat(controls) + symbol
}

/** An angle written the way people read it, e.g. π/2 or 0.3π. */
export function formatAngle(radians: number): string {
  const turns = radians / Math.PI
  for (const d of [1, 2, 3, 4, 6, 8]) {
    const n = Math.round(turns * d)
    if (n !== 0 && Math.abs(turns * d - n) < 1e-9)
      return `${n < 0 ? '−' : ''}${Math.abs(n) === 1 ? '' : Math.abs(n)}π${d === 1 ? '' : `/${d}`}`
  }
  return radians === 0 ? '0' : `${Number(turns.toFixed(3))}π`
}

/** The text on a gate tile. */
export function tileLabel(name: string, params: number[]): string {
  const { symbol } = gateInfo(name)
  return params.length ? `${symbol}(${params.map(formatAngle).join(', ')})` : symbol
}

/** The LaTeX for a gate's symbol when it is a formula (reset is a ket), otherwise null. */
export function symbolLatex(name: string): string | null {
  return name === 'reset' ? '\\lvert 0\\rangle' : null
}
