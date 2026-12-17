/** Qiskit (Python) code for a circuit, for the Python panel and its export. Pure, so it is easy to test. */
import { ordered, type Doc } from './document.ts'

const TINY = 1e-9

/** An angle in radians as Python: `pi / 2`, `-3 * pi / 4`, or the plain number when it is not a simple fraction of pi. */
export function pythonAngle(radians: number): string {
  const turns = radians / Math.PI
  for (let d = 1; d <= 16; d++) {
    const n = Math.round(turns * d)
    if (n === 0 || Math.abs(turns * d - n) > TINY) continue
    const top = n === 1 ? 'pi' : n === -1 ? '-pi' : `${n} * pi`
    return d === 1 ? top : `${top} / ${d}`
  }
  return radians === 0 ? '0' : String(radians)
}

/** The marker line that starts the part that runs the circuit, after the part that builds it. */
export const RUN_MARKER = '# Run it on a simulator that comes with Qiskit.'

/**
 * A complete script: it builds the circuit and runs it on Qiskit's built-in BasicSimulator, so `pip install qiskit` is enough.
 * Counts follow Qiskit's order, with the rightmost bit the first classical wire (c0).
 */
export function toPython(doc: Doc, shots = 1024): string {
  const measured = doc.items.some(i => i.name === 'measure')
  const body: string[] = []
  let usesPi = false
  for (const { name, wires, params, clbit } of ordered(doc)) {
    if (name === 'measure') body.push(`qc.measure(${wires[0]}, ${clbit})`)
    else if (name === 'barrier') body.push(wires.length === doc.qubits ? 'qc.barrier()' : `qc.barrier(${wires.join(', ')})`)
    else {
      const angles = params.map(pythonAngle)
      if (angles.some(a => a.includes('pi'))) usesPi = true
      body.push(`qc.${name}(${[...angles, ...wires].join(', ')})`)
    }
  }
  // With no measure gates every qubit is measured at the end, and the classical wires drawn (if any) are not used.
  const clbits = measured ? doc.clbits : 0
  const lines = ['# Exported from QCLearn.', '']
  if (usesPi) lines.push('from math import pi', '')
  lines.push(
    'from qiskit import QuantumCircuit, transpile',
    'from qiskit.providers.basic_provider import BasicSimulator',
    '',
    `qc = QuantumCircuit(${doc.qubits}${clbits ? `, ${clbits}` : ''})`,
    ...body,
    '',
    RUN_MARKER,
  )
  if (!measured) lines.push('# There are no measure gates, so every qubit is measured at the end.', 'qc.measure_all()')
  lines.push(
    'simulator = BasicSimulator()',
    `counts = simulator.run(transpile(qc, simulator), shots=${shots}).result().get_counts()`,
    '',
    `# The rightmost bit is ${measured ? 'c0' : 'q0'}.`,
    'print(counts)',
    '',
  )
  return lines.join('\n')
}
