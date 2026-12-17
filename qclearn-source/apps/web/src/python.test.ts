/// <reference types="node" />
import { describe, expect, test } from 'vitest'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { addClbit, emptyDoc, place, setClbit, type Doc } from './document.ts'
import { EXAMPLES, sequence } from './examples.ts'
import { countProbabilities, exactProbabilities } from './docgen.ts'
import { RUN_MARKER, pythonAngle, toPython } from './python.ts'

describe('angles as Python', () => {
  test.each([
    [Math.PI, 'pi'], [-Math.PI, '-pi'], [Math.PI / 2, 'pi / 2'], [-Math.PI / 4, '-pi / 4'], [3 * Math.PI / 4, '3 * pi / 4'],
    [-3 * Math.PI / 8, '-3 * pi / 8'], [2 * Math.PI, '2 * pi'], [0.3 * Math.PI, '3 * pi / 10'], [0, '0'],
  ])('%s is %s', (radians, text) => expect(pythonAngle(radians)).toBe(text))

  test('an angle that is not a simple fraction of pi is written as the exact number', () => {
    const odd = 0.123456789 * Math.PI
    expect(pythonAngle(odd)).toBe(String(odd))
    expect(Number(pythonAngle(odd))).toBe(odd)
  })
})

describe('the script', () => {
  test('a Bell pair with no measures measures everything at the end and says so', () => {
    const doc = sequence(2, [['h', [0]], ['cx', [0, 1]]])
    expect(toPython(doc, 500)).toBe(
      [
        '# Exported from QCLearn.', '',
        'from qiskit import QuantumCircuit, transpile',
        'from qiskit.providers.basic_provider import BasicSimulator', '',
        'qc = QuantumCircuit(2)', 'qc.h(0)', 'qc.cx(0, 1)', '',
        RUN_MARKER,
        '# There are no measure gates, so every qubit is measured at the end.',
        'qc.measure_all()',
        'simulator = BasicSimulator()',
        'counts = simulator.run(transpile(qc, simulator), shots=500).result().get_counts()', '',
        '# The rightmost bit is q0.',
        'print(counts)', '',
      ].join('\n'),
    )
  })

  test('measures name their classical wire, and the classical wires are declared', () => {
    let doc = place(emptyDoc(), 'x', 0, 0)
    doc = place(addClbit(addClbit(doc)), 'measure', 0, 1)
    doc = setClbit(doc, doc.items[1].id, 1)
    const code = toPython(doc)
    expect(code).toContain('qc = QuantumCircuit(2, 2)')
    expect(code).toContain('qc.measure(0, 1)')
    expect(code).not.toContain('measure_all')
    expect(code).toContain('# The rightmost bit is c0.')
  })

  test('classical wires nobody measures into are left out when every qubit is measured at the end', () => {
    expect(toPython(addClbit(place(emptyDoc(), 'x', 0, 0)))).toContain('qc = QuantumCircuit(2)\n')
  })

  test('rotations, barriers and resets', () => {
    const base = sequence(3, [['rx', [0], Math.PI / 2], ['barrier', [0, 1, 2]], ['reset', [0]]])
    // A barrier over only some wires, which the editor allows after a wire is removed.
    const doc: Doc = { ...base, items: [...base.items, { id: 'b', column: 5, name: 'barrier', wires: [1, 2], params: [] }] }
    const code = toPython(doc)
    expect(code).toContain('from math import pi')
    expect(code).toContain('qc.rx(pi / 2, 0)')
    expect(code).toContain('qc.barrier()\n')
    expect(code).toContain('qc.barrier(1, 2)')
    expect(code).toContain('qc.reset(0)')
  })

  test('pi is imported only when an angle uses it', () => {
    expect(toPython(sequence(1, [['h', [0]]]))).not.toContain('from math import pi')
  })

  test('the gates come in circuit order, left to right', () => {
    const lines = toPython(sequence(2, [['h', [0]], ['x', [1]], ['cx', [0, 1]], ['z', [0]]])).split('\n').filter(l => l.startsWith('qc.') && !l.startsWith('qc.measure_all'))
    expect(lines).toEqual(['qc.h(0)', 'qc.x(1)', 'qc.cx(0, 1)', 'qc.z(0)'])
  })
})

// Run every example in real Qiskit when it is installed in the project's .venv (see the README); otherwise this is skipped.
const python = new URL('../../../.venv/Scripts/python.exe', import.meta.url)
const real = existsSync(python)
describe.skipIf(!real)('the exported code in real Qiskit', () => {
  const run = (code: string) => {
    const result = spawnSync(python.pathname.replace(/^\//, ''), ['-I', '-'], { input: code, encoding: 'utf8', timeout: 120000 })
    if (result.status !== 0) throw new Error(result.stderr || 'python failed')
    return result.stdout
  }

  test.each(EXAMPLES.map(e => [e.id, e.doc] as const))('%s gives the same state as the simulator', (_, doc: Doc) => {
    // Build the circuit, drop the measures, and ask Qiskit for the exact probabilities.
    const build = toPython(doc).split(RUN_MARKER)[0]
    const code = `${build}
import json
from qiskit import QuantumCircuit as Q
from qiskit.quantum_info import Statevector
bare = Q(qc.num_qubits)
for inst in qc.data:
    if inst.operation.name == 'measure':
        continue
    bare.append(inst.operation, [bare.qubits[qc.find_bit(q).index] for q in inst.qubits])
print(json.dumps(Statevector.from_instruction(bare).probabilities_dict()))
`
    const theirs = JSON.parse(run(code)) as Record<string, number>
    const ours = exactProbabilities(doc)
    for (const key of new Set([...Object.keys(theirs), ...Object.keys(ours)])) expect(theirs[key] ?? 0, key).toBeCloseTo(ours[key] ?? 0, 6)
  }, 120000)

  test.each(EXAMPLES.map(e => [e.id, e.doc] as const))('%s gives the counts the documentation promises', (_, doc: Doc) => {
    const shots = 4000
    const out = run(toPython(doc, shots).replace('print(counts)', 'import json\nprint(json.dumps(counts))'))
    const counts = JSON.parse(out) as Record<string, number>
    const expected = countProbabilities(doc, exactProbabilities(doc))
    expect(Object.keys(counts).sort()).toEqual(Object.keys(expected).sort())
    for (const [key, p] of Object.entries(expected)) expect(Math.abs(counts[key] / shots - p), key).toBeLessThan(5 * Math.sqrt(Math.max(0, p * (1 - p)) / shots) + 1e-9)
  }, 120000)
})
