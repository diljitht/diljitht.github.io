import { describe, expect, test } from 'vitest'
import { EXAMPLES } from './examples.ts'
import { execute } from './execute.ts'
import { parse, serialize } from './files.ts'
import { MAX_QUBITS } from './document.ts'

const example = (id: string) => EXAMPLES.find(e => e.id === id)!
const prob = (id: string, keep: (bits: string) => boolean) => {
  const { probabilities } = execute(example(id).doc, 1024)
  return Object.entries(probabilities!).filter(([bits]) => keep(bits)).reduce((s, [, p]) => s + p, 0)
}

describe('examples', () => {
  test('ids are unique and the new algorithms are there', () => {
    const ids = EXAMPLES.map(e => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ['teleportation', 'grover-2', 'grover-3', 'shor-15']) expect(ids).toContain(id)
  })

  test.each(EXAMPLES.map(e => [e.id, e] as const))('%s is a valid circuit that fits the site', (_, e) => {
    expect(e.doc.qubits).toBeLessThanOrEqual(MAX_QUBITS)
    expect(parse(serialize(e.doc))).toEqual(e.doc)
    expect(e.about.length).toBeGreaterThan(10)
  })

  test('teleportation: undoing the preparation on qubit 2 always reads 0, and the other two qubits are uniform', () => {
    expect(prob('teleportation', b => b[0] === '1')).toBeLessThan(1e-9)
    for (const pair of ['00', '01', '10', '11']) expect(prob('teleportation', b => b.slice(1) === pair)).toBeCloseTo(0.25, 6)
  })

  test('Grover on 2 qubits finds 11 with certainty', () => {
    expect(prob('grover-2', b => b === '11')).toBeCloseTo(1, 9)
  })

  test('Grover on 3 qubits finds 101 about 94.5% of the time after two rounds', () => {
    expect(prob('grover-3', b => b === '101')).toBeCloseTo(0.9453, 3)
  })

  test('Shor for 15 with a = 2: the counting register (classical wires c0 to c2) reads 0, 2, 4 or 6, since the period is 4', () => {
    const doc = example('shor-15').doc
    expect(doc.clbits).toBe(3)
    const { counts } = execute(doc, 8192)
    expect(Object.keys(counts).sort()).toEqual(['000', '010', '100', '110'])
    for (const n of Object.values(counts)) expect(Math.abs(n / 8192 - 0.25)).toBeLessThan(0.05)
  })

  test('each measure in an example writes to its own classical wire', () => {
    for (const e of EXAMPLES) {
      const wires = e.doc.items.filter(i => i.name === 'measure').map(i => i.clbit)
      expect(new Set(wires).size, e.id).toBe(wires.length)
      expect(e.doc.clbits, e.id).toBe(wires.length)
    }
  })
})
