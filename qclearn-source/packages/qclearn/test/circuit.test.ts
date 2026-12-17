import { describe, expect, test } from 'vitest'
import { CXGate, ClassicalRegister, QiskitError, QuantumCircuit, QuantumRegister } from '../src/index.ts'

const shape = (qc: QuantumCircuit) =>
  qc.data.map(i => [i.operation.name, i.qubits.map(q => qc.find_bit(q).index), i.clbits.map(b => qc.find_bit(b).index)])

describe('QuantumCircuit', () => {
  test('records instructions in order with wires', () => {
    const qc = new QuantumCircuit(2, 2)
    qc.h(0).cx(0, 1)
    qc.rx(0.5, 1)
    expect(shape(qc)).toEqual([['h', [0], []], ['cx', [0, 1], []], ['rx', [1], []]])
    expect(qc.data[2].operation.params).toEqual([0.5])
    expect([qc.num_qubits, qc.num_clbits]).toEqual([2, 2])
    expect([qc.qregs[0].name, qc.cregs[0].name]).toEqual(['q', 'c'])
  })

  test('broadcasts like Qiskit', () => {
    const qc = new QuantumCircuit(3, 3)
    qc.h([0, 1])
    qc.cx(0, [1, 2])
    qc.measure([0, 1, 2], [0, 1, 2])
    expect(qc.data).toHaveLength(7)
  })

  test('registers can be used as arguments', () => {
    const a = new QuantumRegister(2, 'a')
    const out = new ClassicalRegister(2, 'out')
    const qc = new QuantumCircuit(a, out)
    qc.x(a)
    qc.measure(a, out)
    qc.h(a[1])
    expect(shape(qc)).toEqual([['x', [0], []], ['x', [1], []], ['measure', [0], [0]], ['measure', [1], [1]], ['h', [1], []]])
  })

  test('a negative index counts from the end', () => {
    const qc = new QuantumCircuit(3)
    qc.h(-1)
    expect(shape(qc)).toEqual([['h', [2], []]])
  })

  test('measure_all adds a register called meas', () => {
    const qc = new QuantumCircuit(2)
    qc.measure_all()
    expect(qc.cregs.map(r => r.name)).toEqual(['meas'])
    expect(qc.data.map(i => i.operation.name)).toEqual(['barrier', 'measure', 'measure'])
  })

  test('reset, barrier, append and global_phase', () => {
    const qc = new QuantumCircuit(2)
    qc.reset(0).barrier().append(new CXGate(), [1, 0])
    qc.global_phase = 0.25
    expect(shape(qc)).toEqual([['reset', [0], []], ['barrier', [0, 1], []], ['cx', [1, 0], []]])
    expect(qc.global_phase).toBe(0.25)
  })

  test('copy is independent', () => {
    const qc = new QuantumCircuit(1)
    const copy = qc.copy()
    copy.measure_all()
    expect([qc.data.length, qc.cregs.length, copy.data.length]).toEqual([0, 0, 2])
  })

  test.each<[string, (qc: QuantumCircuit) => unknown]>([
    ['same wire twice', qc => qc.cx(1, 1)],
    ['index too high', qc => qc.h(2)],
    ['index too low', qc => qc.h(-3)],
    ['fractional index', qc => qc.h(0.5)],
    ['NaN angle', qc => qc.rx(NaN, 0)],
    ['unequal measure', qc => qc.measure([0, 1], [0])],
    ['unequal broadcast', qc => qc.cx([0, 1], [0, 1, 0])],
    ['second broadcast target bad', qc => qc.cx([0, 1], [1, 1])],
    ['foreign bit', qc => qc.h(new QuantumRegister(1)[0])],
    ['wrong number of wires', qc => qc.append(new CXGate(), [0])],
    ['infinite global phase', qc => (qc.global_phase = Infinity)],
  ])('bad input (%s) throws and changes nothing', (_, bad) => {
    const qc = new QuantumCircuit(2, 2)
    expect(() => bad(qc)).toThrow(QiskitError)
    expect(qc.data).toHaveLength(0)
    expect(qc.global_phase).toBe(0)
  })

  test('two registers cannot share a name', () => {
    expect(() => new QuantumCircuit(new QuantumRegister(1, 'a'), new QuantumRegister(1, 'a'))).toThrow(QiskitError)
  })
})
