import { describe, expect, test } from 'vitest'
import * as lib from '../src/index.ts'

const KEPT = ['QuantumCircuit', 'Simulator', 'Statevector', 'Instruction', 'STANDARD_GATES', 'c']
const REMOVED = [
  // noise, exports, primitives
  'NoiseModel', 'QuantumError', 'ReadoutError', 'depolarizing_error', 'DensityMatrix', 'SuperOp', 'Kraus', 'Choi', 'PTM',
  'Estimator', 'Sampler', 'noisy_density_matrix', 'noisy_probabilities', 'to_python', 'qasm3',
  // operators and Paulis
  'Pauli', 'SparsePauliOp', 'Operator',
  // control flow and custom gates
  'IfElseOp', 'WhileLoopOp', 'ForLoopOp', 'SwitchCaseOp', 'ControlledGate', 'UnitaryGate', 'Initialize', 'StatePreparation',
  // parameters
  'Parameter', 'ParameterExpression', 'ParameterVector',
]

describe('the library keeps only what a beginner course needs', () => {
  test.each(KEPT)('%s is exported', name => expect(name in lib).toBe(true))
  test.each(REMOVED)('%s is gone', name => expect(name in lib).toBe(false))
})

test('a Statevector has no operator or expectation methods', () => {
  const state = lib.Statevector.from_instruction(new lib.QuantumCircuit(1))
  expect('expectation_value' in state).toBe(false)
  expect('to_operator' in state).toBe(false)
})

test('a circuit has no control flow, custom-gate or parameter methods', () => {
  const qc = new lib.QuantumCircuit(1) as unknown as Record<string, unknown>
  for (const name of ['if_test', 'while_loop', 'for_loop', 'switch', 'to_gate', 'to_instruction', 'compose', 'inverse', 'power', 'control', 'unitary', 'initialize', 'delay', 'assign_parameters', 'parameters'])
    expect(name in qc, name).toBe(false)
})
