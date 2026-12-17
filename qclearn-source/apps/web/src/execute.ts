/** Runs the edited circuit. Pure, so it can run in a worker or in a test. */
import { QuantumCircuit, Simulator, Statevector } from 'qclearn'
import { ordered, toCircuit, type Doc } from './document.ts'

export type RunResult = {
  counts: Record<string, number>
  /** Exact probabilities, or null when the circuit does not allow them (see `note`). */
  probabilities: Record<string, number> | null
  note: string | null
  autoMeasured: boolean
}

export function execute(doc: Doc, shots: number): RunResult {
  const autoMeasured = !doc.items.some(i => i.name === 'measure')
  // With no measures drawn, every qubit is measured at the end into counts of its own, whatever classical wires there are.
  const circuit = toCircuit(autoMeasured ? { ...doc, clbits: 0 } : doc)
  if (autoMeasured) circuit.measure_all()
  const counts = new Simulator().run(circuit, { shots }).result().get_counts()
  return { counts, ...exact(doc), autoMeasured }
}

/** What the exact state can tell: probabilities, when the circuit allows it. */
function exact(doc: Doc): Pick<RunResult, 'probabilities' | 'note'> {
  const none = (note: string) => ({ probabilities: null, note })
  const done = new Set<number>()
  for (const item of ordered(doc)) {
    if (item.name === 'measure') done.add(item.wires[0])
    else if (item.name === 'reset') return none("State probabilities aren't shown for circuits that reset a qubit.")
    else if (item.name !== 'barrier' && item.wires.some(w => done.has(w)))
      return none("State probabilities aren't shown when a gate follows a measure.")
  }
  const unmeasured: QuantumCircuit = toCircuit({ ...doc, items: doc.items.filter(i => i.name !== 'measure') })
  return { probabilities: Statevector.from_instruction(unmeasured).probabilities_dict(), note: null }
}
