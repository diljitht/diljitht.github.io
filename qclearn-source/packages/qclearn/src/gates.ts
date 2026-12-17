/**
 * Qiskit's unitary standard gates.
 *
 * Matrices are little-endian like Qiskit's: bit 0 of a row or column index is the
 * gate's first wire, so for a controlled gate the controls are the low bits.
 */
import { c, expi, identity, mul, type Complex, type Matrix } from './complex.ts'
import { QiskitError } from './errors.ts'
import { Gate } from './gate.ts'

export interface GateSpec {
  name: string
  className: string
  numQubits: number
  params: string[]
  /** Name of the QuantumCircuit method, or null when Qiskit has none. */
  method: string | null
  matrix(params: number[]): Matrix
}

const O = c(0)
const I = c(1)
const i = c(0, 1)
const mi = c(0, -1)
const h = Math.SQRT1_2

const diag = (...d: Complex[]): Matrix => d.map((value, row) => d.map((_, col) => (row === col ? value : O)))
const perm = (to: number[], phases: Complex[] = to.map(() => I)): Matrix =>
  to.map((source, row) => to.map((_, col) => (col === source ? phases[row] : O)))

/** `base` acts on the high bits when every one of the `controls` low bits is 1. */
function controlled(base: Matrix, controls: number): Matrix {
  const mask = (1 << controls) - 1
  const result = identity(base.length << controls)
  for (let row = 0; row < base.length; row++)
    for (let col = 0; col < base.length; col++) result[(row << controls) | mask][(col << controls) | mask] = base[row][col]
  return result
}

function u(theta: number, phi: number, lam: number): Matrix {
  const cos = Math.cos(theta / 2)
  const sin = Math.sin(theta / 2)
  return [
    [c(cos), mul(c(-sin), expi(lam))],
    [mul(c(sin), expi(phi)), mul(c(cos), expi(phi + lam))],
  ]
}
const rx = (t: number): Matrix => {
  const cos = c(Math.cos(t / 2))
  const sin = c(0, -Math.sin(t / 2))
  return [[cos, sin], [sin, cos]]
}
const ry = (t: number): Matrix => {
  const cos = Math.cos(t / 2)
  const sin = Math.sin(t / 2)
  return [[c(cos), c(-sin)], [c(sin), c(cos)]]
}
const rz = (t: number): Matrix => diag(expi(-t / 2), expi(t / 2))
const phase = (lam: number): Matrix => diag(I, expi(lam))

const X: Matrix = [[O, I], [I, O]]
const Y: Matrix = [[O, mi], [i, O]]
const Z: Matrix = diag(I, c(-1))
const H: Matrix = [[c(h), c(h)], [c(h), c(-h)]]
const SX: Matrix = [[c(0.5, 0.5), c(0.5, -0.5)], [c(0.5, -0.5), c(0.5, 0.5)]]
const SXDG: Matrix = [[c(0.5, -0.5), c(0.5, 0.5)], [c(0.5, 0.5), c(0.5, -0.5)]]
const S = phase(Math.PI / 2)
const SDG = phase(-Math.PI / 2)
const SWAP = perm([0, 2, 1, 3])

/** Matrix whose only entries are on the diagonal and the anti-diagonal. */
function cross(main: Complex[], anti: Complex[]): Matrix {
  const size = main.length
  return main.map((value, row) =>
    main.map((_, col) => (col === row ? value : col === size - 1 - row ? anti[row] : O)),
  )
}

function rccx(): Matrix {
  const m = identity(8)
  m[3][3] = O
  m[7][7] = O
  m[3][7] = mi
  m[7][3] = i
  m[5][5] = c(-1)
  return m
}

function rcccx(): Matrix {
  const m = identity(16)
  m[3][3] = i
  m[11][11] = mi
  m[7][7] = O
  m[15][15] = O
  m[7][15] = I
  m[15][7] = c(-1)
  return m
}

type Row = [name: string, className: string, numQubits: number, params: string, matrix: (p: number[]) => Matrix]

const TABLE: Row[] = [
  ['id', 'IGate', 1, '', () => identity(2)],
  ['x', 'XGate', 1, '', () => X],
  ['y', 'YGate', 1, '', () => Y],
  ['z', 'ZGate', 1, '', () => Z],
  ['h', 'HGate', 1, '', () => H],
  ['s', 'SGate', 1, '', () => S],
  ['sdg', 'SdgGate', 1, '', () => SDG],
  ['t', 'TGate', 1, '', () => phase(Math.PI / 4)],
  ['tdg', 'TdgGate', 1, '', () => phase(-Math.PI / 4)],
  ['sx', 'SXGate', 1, '', () => SX],
  ['sxdg', 'SXdgGate', 1, '', () => SXDG],
  ['rx', 'RXGate', 1, 'theta', ([t]) => rx(t)],
  ['ry', 'RYGate', 1, 'theta', ([t]) => ry(t)],
  ['rz', 'RZGate', 1, 'phi', ([t]) => rz(t)],
  ['p', 'PhaseGate', 1, 'theta', ([t]) => phase(t)],
  ['r', 'RGate', 1, 'theta phi', ([t, p]) => {
    const cos = c(Math.cos(t / 2))
    const sin = c(0, -Math.sin(t / 2))
    return [[cos, mul(sin, expi(-p))], [mul(sin, expi(p)), cos]]
  }],
  ['u', 'UGate', 1, 'theta phi lam', ([t, p, l]) => u(t, p, l)],
  ['u1', 'U1Gate', 1, 'lam', ([l]) => phase(l)],
  ['u2', 'U2Gate', 1, 'phi lam', ([p, l]) => u(Math.PI / 2, p, l)],
  ['u3', 'U3Gate', 1, 'theta phi lam', ([t, p, l]) => u(t, p, l)],
  ['cx', 'CXGate', 2, '', () => controlled(X, 1)],
  ['cy', 'CYGate', 2, '', () => controlled(Y, 1)],
  ['cz', 'CZGate', 2, '', () => controlled(Z, 1)],
  ['ch', 'CHGate', 2, '', () => controlled(H, 1)],
  ['cs', 'CSGate', 2, '', () => controlled(S, 1)],
  ['csdg', 'CSdgGate', 2, '', () => controlled(SDG, 1)],
  ['csx', 'CSXGate', 2, '', () => controlled(SX, 1)],
  ['swap', 'SwapGate', 2, '', () => SWAP],
  ['iswap', 'iSwapGate', 2, '', () => perm([0, 2, 1, 3], [I, i, i, I])],
  ['dcx', 'DCXGate', 2, '', () => perm([0, 3, 1, 2])],
  ['ecr', 'ECRGate', 2, '', () => {
    const a = c(h)
    const p = c(0, h)
    const m = c(0, -h)
    return [[O, a, O, p], [a, O, m, O], [O, p, O, a], [m, O, a, O]]
  }],
  ['cp', 'CPhaseGate', 2, 'theta', ([t]) => controlled(phase(t), 1)],
  ['crx', 'CRXGate', 2, 'theta', ([t]) => controlled(rx(t), 1)],
  ['cry', 'CRYGate', 2, 'theta', ([t]) => controlled(ry(t), 1)],
  ['crz', 'CRZGate', 2, 'theta', ([t]) => controlled(rz(t), 1)],
  ['cu1', 'CU1Gate', 2, 'lam', ([l]) => controlled(phase(l), 1)],
  ['cu3', 'CU3Gate', 2, 'theta phi lam', ([t, p, l]) => controlled(u(t, p, l), 1)],
  ['cu', 'CUGate', 2, 'theta phi lam gamma', ([t, p, l, g]) =>
    controlled(u(t, p, l).map(row => row.map(v => mul(expi(g), v))), 1)],
  ['rxx', 'RXXGate', 2, 'theta', ([t]) => {
    const s = c(0, -Math.sin(t / 2))
    return cross(Array(4).fill(c(Math.cos(t / 2))), [s, s, s, s])
  }],
  ['ryy', 'RYYGate', 2, 'theta', ([t]) => {
    const s = c(0, Math.sin(t / 2))
    const m = c(0, -Math.sin(t / 2))
    return cross(Array(4).fill(c(Math.cos(t / 2))), [s, m, m, s])
  }],
  ['rzz', 'RZZGate', 2, 'theta', ([t]) => diag(expi(-t / 2), expi(t / 2), expi(t / 2), expi(-t / 2))],
  ['rzx', 'RZXGate', 2, 'theta', ([t]) => {
    const cos = c(Math.cos(t / 2))
    const s = c(0, Math.sin(t / 2))
    const m = c(0, -Math.sin(t / 2))
    return [[cos, O, m, O], [O, cos, O, s], [m, O, cos, O], [O, s, O, cos]]
  }],
  ['xx_minus_yy', 'XXMinusYYGate', 2, 'theta beta', ([t, b]) => {
    const cos = c(Math.cos(t / 2))
    const s = c(0, -Math.sin(t / 2))
    return [[cos, O, O, mul(s, expi(-b))], [O, I, O, O], [O, O, I, O], [mul(s, expi(b)), O, O, cos]]
  }],
  ['xx_plus_yy', 'XXPlusYYGate', 2, 'theta beta', ([t, b]) => {
    const cos = c(Math.cos(t / 2))
    const s = c(0, -Math.sin(t / 2))
    return [[I, O, O, O], [O, cos, mul(s, expi(-b)), O], [O, mul(s, expi(b)), cos, O], [O, O, O, I]]
  }],
  ['ccx', 'CCXGate', 3, '', () => controlled(X, 2)],
  ['ccz', 'CCZGate', 3, '', () => controlled(Z, 2)],
  ['cswap', 'CSwapGate', 3, '', () => controlled(SWAP, 1)],
  ['rccx', 'RCCXGate', 3, '', rccx],
  ['c3sx', 'C3SXGate', 4, '', () => controlled(SX, 3)],
  ['rcccx', 'RC3XGate', 4, '', rcccx],
  ['global_phase', 'GlobalPhaseGate', 0, 'phase', ([p]) => [[expi(p)]]],
]

const NO_METHOD = new Set(['c3sx', 'cu1', 'cu3', 'u1', 'u2', 'u3', 'xx_minus_yy', 'xx_plus_yy', 'global_phase'])

export const STANDARD_GATES: ReadonlyMap<string, GateSpec> = new Map(
  TABLE.map(([name, className, numQubits, params, matrix]) => [
    name,
    { name, className, numQubits, params: params ? params.split(' ') : [], method: NO_METHOD.has(name) ? null : name, matrix },
  ]),
)

type GateClass = new (...params: number[]) => Gate

function gateClass(name: string): GateClass {
  const spec = STANDARD_GATES.get(name)!
  return class extends Gate {
    constructor(...params: number[]) {
      if (params.length !== spec.params.length || !params.every(p => typeof p === 'number' && Number.isFinite(p)))
        throw new QiskitError(`${name} needs ${spec.params.length} finite parameter(s): ${spec.params.join(', ') || 'none'}`)
      super(name, spec.numQubits, params)
    }
  }
}

// One class per gate, under Qiskit's class name.
export const IGate = gateClass('id')
export const XGate = gateClass('x')
export const YGate = gateClass('y')
export const ZGate = gateClass('z')
export const HGate = gateClass('h')
export const SGate = gateClass('s')
export const SdgGate = gateClass('sdg')
export const TGate = gateClass('t')
export const TdgGate = gateClass('tdg')
export const SXGate = gateClass('sx')
export const SXdgGate = gateClass('sxdg')
export const RXGate = gateClass('rx')
export const RYGate = gateClass('ry')
export const RZGate = gateClass('rz')
export const PhaseGate = gateClass('p')
export const RGate = gateClass('r')
export const UGate = gateClass('u')
export const U1Gate = gateClass('u1')
export const U2Gate = gateClass('u2')
export const U3Gate = gateClass('u3')
export const CXGate = gateClass('cx')
export const CYGate = gateClass('cy')
export const CZGate = gateClass('cz')
export const CHGate = gateClass('ch')
export const CSGate = gateClass('cs')
export const CSdgGate = gateClass('csdg')
export const CSXGate = gateClass('csx')
export const SwapGate = gateClass('swap')
export const iSwapGate = gateClass('iswap')
export const DCXGate = gateClass('dcx')
export const ECRGate = gateClass('ecr')
export const CPhaseGate = gateClass('cp')
export const CRXGate = gateClass('crx')
export const CRYGate = gateClass('cry')
export const CRZGate = gateClass('crz')
export const CU1Gate = gateClass('cu1')
export const CU3Gate = gateClass('cu3')
export const CUGate = gateClass('cu')
export const RXXGate = gateClass('rxx')
export const RYYGate = gateClass('ryy')
export const RZZGate = gateClass('rzz')
export const RZXGate = gateClass('rzx')
export const XXMinusYYGate = gateClass('xx_minus_yy')
export const XXPlusYYGate = gateClass('xx_plus_yy')
export const CCXGate = gateClass('ccx')
export const CCZGate = gateClass('ccz')
export const CSwapGate = gateClass('cswap')
export const RCCXGate = gateClass('rccx')
export const C3SXGate = gateClass('c3sx')
export const RC3XGate = gateClass('rcccx')
export const GlobalPhaseGate = gateClass('global_phase')
