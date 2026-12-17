import { describe, expect, test } from 'vitest'
import { QiskitError, QuantumCircuit } from '../src/index.ts'

describe('circuit information', () => {
  const bell = () => {
    const qc = new QuantumCircuit(2, 2)
    qc.h(0).cx(0, 1).barrier().measure(0, 0).measure(1, 1)
    return qc
  }

  test('size, depth and width ignore the barrier', () => {
    const qc = bell()
    expect([qc.size(), qc.depth(), qc.width()]).toEqual([4, 3, 4])
  })

  test('count_ops lists the most frequent first, and nonlocal gates are the ones on two or more qubits', () => {
    const qc = bell()
    expect(Object.entries(qc.count_ops())).toEqual([['measure', 2], ['h', 1], ['cx', 1], ['barrier', 1]])
    expect(qc.num_nonlocal_gates()).toBe(1)
  })

  test('an empty circuit', () => {
    const qc = new QuantumCircuit(3)
    expect([qc.size(), qc.depth(), qc.width(), qc.num_nonlocal_gates()]).toEqual([0, 0, 3, 0])
    expect(qc.count_ops()).toEqual({})
  })

  test('a filter that is not a function is an error', () => {
    expect(() => new QuantumCircuit(1).size('h' as never)).toThrow(QiskitError)
  })
})
