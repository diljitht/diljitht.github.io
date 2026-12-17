/**
 * Writes docs/gates.md and docs/examples.md. Every number in them comes from the simulator, never from
 * memory, and docs.test.ts fails when a file differs from what this produces
 * (run `UPDATE_DOCS=1 npx vitest run src/docs.test.ts -w qclearn-web` from the repo root to rewrite them).
 */
import { STANDARD_GATES, type Complex } from 'qclearn'
import { ordered, type Doc } from './document.ts'
import { EXAMPLES, sequence, type Op } from './examples.ts'
import { gateInfo, formatAngle } from './help.ts'
import { stateAt } from './state.ts'

const TINY = 1e-9
const MINUS = '−'

/** √x as [a, b] with √x = a·√b and b square-free. */
function simplify(x: number): [number, number] {
  let a = 1
  let b = x
  for (let f = 2; f * f <= b; f++) while (b % (f * f) === 0) { b /= f * f; a *= f }
  return [a, b]
}

/** A non-negative root as text: 3, √2, 8√2. */
const rootText = (x: number) => {
  const [a, b] = simplify(x)
  return b === 1 ? String(a) : `${a === 1 ? '' : a}√${b}`
}

/** √p as text for a probability p = n/d: 1/√2, 1/2, √3/2, 11/(8√2), … or null when p is not a small fraction. */
function sizeText(p: number): string | null {
  for (let d = 1; d <= 512; d++) {
    const n = Math.round(p * d)
    if (n < 1 || Math.abs(p * d - n) > TINY) continue
    const top = rootText(n)
    const bottom = rootText(d)
    if (bottom === '1') return top === '1' ? '' : top
    const plain = /^\d+$/.test(bottom)
    return `${top}/${plain || bottom.startsWith('√') ? bottom : `(${bottom})`}`
  }
  return null
}

/** The phase as text: '' for 0, '−' for π, 'i', '−i', or e^(iπ/4) style. Null when it is not a simple fraction of π. */
function phaseText(phase: number): string | null {
  for (const d of [1, 2, 4, 8, 3, 6, 12]) {
    const k = Math.round((phase / Math.PI) * d)
    if (Math.abs((phase / Math.PI) * d - k) > TINY) continue
    if (k === 0) return ''
    if (k === d || k === -d) return MINUS
    if (k * 2 === d) return 'i'
    if (k * 2 === -d) return `${MINUS}i`
    const g = (a: number, b: number): number => (b ? g(b, a % b) : Math.abs(a))
    const div = g(k, d)
    const [n, m] = [k / div, d / div]
    return `e^(${n < 0 ? MINUS : ''}i${Math.abs(n) === 1 ? '' : Math.abs(n)}π${m === 1 ? '' : `/${m}`})`
  }
  return null
}

const bits = (index: number, qubits: number) => index.toString(2).padStart(qubits, '0')

/**
 * A state as exact text, e.g. (|00⟩ + |11⟩)/√2. Unless `keepGlobalPhase`, the global phase is removed (the first non-zero
 * amplitude is made real and positive), because it cannot be observed. Throws when an amplitude is not a simple fraction, so the
 * documents never contain a rounded number by accident.
 */
export function stateText(state: Complex[], qubits: number, keepGlobalPhase = false): string {
  const live = state.map((z, i) => ({ z, i })).filter(({ z }) => Math.hypot(z.re, z.im) > TINY)
  if (!live.length) throw new Error('empty state')
  const shift = keepGlobalPhase ? 0 : Math.atan2(live[0].z.im, live[0].z.re)
  const parts = live.map(({ z, i }) => {
    const size = sizeText(Math.hypot(z.re, z.im) ** 2)
    const phase = phaseText(normalise(Math.atan2(z.im, z.re) - shift))
    if (size === null || phase === null) throw new Error(`amplitude ${z.re}+${z.im}i is not a simple fraction`)
    return { size, phase, ket: `|${bits(i, qubits)}⟩` }
  })
  /** One term: the sign and the text after it. */
  const term = (phase: string, size: string, ket: string) => {
    const negative = phase === MINUS || phase === `${MINUS}i`
    const unit = phase === MINUS ? '' : phase === `${MINUS}i` ? 'i' : phase
    const body = size === '' ? `${unit}${ket}` : size.startsWith('1/') ? `${unit || '1'}/${size.slice(2)}${ket}` : `${unit}${size}${ket}`
    return { negative, body }
  }
  const join = (terms: { negative: boolean; body: string }[]) =>
    terms.map((t, k) => (k === 0 ? `${t.negative ? MINUS : ''}${t.body}` : ` ${t.negative ? MINUS : '+'} ${t.body}`)).join('')
  const same = parts.length > 1 && parts.every(p => p.size === parts[0].size) && parts[0].size.startsWith('1/')
  if (same) return `(${join(parts.map(p => term(p.phase, '', p.ket)))})/${parts[0].size.slice(2)}`
  return join(parts.map(p => term(p.phase, p.size, p.ket)))
}

const normalise = (a: number) => {
  let x = a
  while (x > Math.PI) x -= 2 * Math.PI
  while (x <= -Math.PI) x += 2 * Math.PI
  return x
}

/** Amplitude of one basis state with one more gate: used by the gate reference. */
function applyTo(name: string, wires: number[], angle: number | undefined, qubits: number, input: number): Complex[] {
  const prepare: Op[] = []
  for (let q = 0; q < qubits; q++) if ((input >> q) & 1) prepare.push(['x', [q]])
  const doc = sequence(qubits, [...prepare, [name, wires, angle]])
  return stateAt(doc, Math.max(...doc.items.map(i => i.column)) + 1).state!
}

type GateDoc = { name: string; wires: number; angle?: number; roles: string; matrix?: string }
const GATE_DOCS: GateDoc[] = [
  { name: 'h', wires: 1, roles: 'one wire', matrix: '(1/√2) [[1, 1], [1, −1]]' },
  { name: 'x', wires: 1, roles: 'one wire', matrix: '[[0, 1], [1, 0]]' },
  { name: 'y', wires: 1, roles: 'one wire', matrix: '[[0, −i], [i, 0]]' },
  { name: 'z', wires: 1, roles: 'one wire', matrix: '[[1, 0], [0, −1]]' },
  { name: 's', wires: 1, roles: 'one wire', matrix: '[[1, 0], [0, i]]' },
  { name: 't', wires: 1, roles: 'one wire', matrix: '[[1, 0], [0, e^(iπ/4)]]' },
  { name: 'rx', wires: 1, angle: Math.PI / 2, roles: 'one wire and an angle θ', matrix: '[[cos(θ/2), −i sin(θ/2)], [−i sin(θ/2), cos(θ/2)]]' },
  { name: 'ry', wires: 1, angle: Math.PI / 2, roles: 'one wire and an angle θ', matrix: '[[cos(θ/2), −sin(θ/2)], [sin(θ/2), cos(θ/2)]]' },
  { name: 'rz', wires: 1, angle: Math.PI / 2, roles: 'one wire and an angle θ', matrix: '[[e^(−iθ/2), 0], [0, e^(iθ/2)]]' },
  { name: 'cx', wires: 2, roles: 'control q0, target q1 (in these tables)' },
  { name: 'cz', wires: 2, roles: 'two wires; it is symmetric, so neither is special' },
  { name: 'swap', wires: 2, roles: 'two wires' },
  { name: 'ccx', wires: 3, roles: 'controls q0 and q1, target q2 (in these tables)' },
]

export function renderGates(): string {
  const out: string[] = []
  out.push('# Gate reference', '', 'Generated by `apps/web/src/docgen.ts` from the simulator; do not edit by hand (see the end of this page).', '')
  out.push(
    'Bit strings are written with the highest-numbered qubit on the left, so the **rightmost bit is q0**. ' +
      '`|10⟩` means q1 = 1 and q0 = 0. This is Qiskit\'s order. The output is exact, including its overall phase.',
    '',
    'Angles in the editor are typed as a multiple of π (type 0.5 for π/2). The tables below use θ = π/2 for the rotations.',
    '',
  )
  for (const g of GATE_DOCS) {
    const info = gateInfo(g.name)
    out.push(`## ${info.title} (\`${g.name}\`)`, '', info.text, '')
    out.push(`Takes: ${g.roles}.`, '')
    if (g.matrix) out.push(`Matrix: \`${g.matrix}\``, '')
    const wires = Array.from({ length: g.wires }, (_, i) => i)
    out.push(g.angle === undefined ? 'What it does to each basis state:' : `What it does to each basis state, for θ = ${formatAngle(g.angle)}:`, '')
    out.push('| Input | Output |', '| --- | --- |')
    for (let input = 0; input < 2 ** g.wires; input++) {
      out.push(`| \`|${bits(input, g.wires)}⟩\` | \`${stateText(applyTo(g.name, wires, g.angle, g.wires, input), g.wires, true)}\` |`)
    }
    out.push('')
  }
  out.push(
    '## Measure, reset and barrier',
    '',
    `**Measure (\`M\`)**: ${gateInfo('measure').text} The result goes to a **classical wire** (c0, c1, …), shown below the qubit wires with a double line. A new measure takes the first classical wire that no other measure writes to, adding one if needed; the Gate panel lets you pick another. Counts have one bit per classical wire with **c0 rightmost**, so a circuit with one measure reports only \`0\` or \`1\`, and measuring q2 into c0 and q0 into c1 reports bit strings like \`10\` (c1 = 1, c0 = 0).`,
    '',
    `**Reset**: ${gateInfo('reset').text}`,
    '',
    `**Barrier**: ${gateInfo('barrier').text}`,
    '',
    '## Keeping this page correct',
    '',
    'Every table above is produced by running the gate on each basis state in the simulator. `docs.test.ts` fails if this file differs from the output; regenerate it with `UPDATE_DOCS=1 npm test`.',
    '',
  )
  return out.join('\n')
}

/** JavaScript for the circuit, in the order the gates are applied. */
export function codeFor(doc: Doc): string {
  const angle = (radians: number) => {
    const turns = radians / Math.PI
    for (const d of [1, 2, 3, 4, 6, 8]) {
      const n = Math.round(turns * d)
      if (n !== 0 && Math.abs(turns * d - n) < TINY) {
        const lead = n === 1 ? '' : n === -1 ? '-' : `${n} * `
        return `${lead}Math.PI${d === 1 ? '' : ` / ${d}`}`
      }
    }
    throw new Error(`no simple form for ${radians}`)
  }
  const lines = [`const qc = new QuantumCircuit(${doc.qubits}${doc.clbits ? `, ${doc.clbits}` : ''})`]
  for (const { name, wires, params, clbit } of ordered(doc)) {
    if (name === 'measure') lines.push(`qc.measure(${wires[0]}, ${clbit})`)
    else if (name === 'barrier') lines.push(`qc.barrier(${wires.join(', ')})`)
    else lines.push(`qc.${name}(${[...params.map(angle), ...wires].join(', ')})`)
  }
  return lines.join('\n')
}

/** What Run reports as counts: the probability of each classical bit string (c0 rightmost), with classical wires nobody wrote to left 0. */
export function countProbabilities(doc: Doc, probabilities: Record<string, number>): Record<string, number> {
  const measures = ordered(doc).filter(i => i.name === 'measure')
  const out: Record<string, number> = {}
  for (const [key, p] of Object.entries(probabilities)) {
    let kept = key
    if (measures.length) {
      const bits = Array<string>(doc.clbits).fill('0')
      for (const m of measures) bits[m.clbit!] = key[doc.qubits - 1 - m.wires[0]]
      kept = bits.reverse().join('')
    }
    out[kept] = (out[kept] ?? 0) + p
  }
  return Object.fromEntries(Object.entries(out).filter(([, p]) => p > TINY).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
}

const percent = (p: number) => `${Number((100 * p).toFixed(4))}%`
const shots = 1024
const expected = (p: number) => Number((shots * p).toFixed(1))

/** The probabilities the editor would show, from the exact state. */
export function exactProbabilities(doc: Doc): Record<string, number> {
  const state = stateAt({ ...doc, items: doc.items.filter(i => i.name !== 'measure') }, 1e6).state!
  return Object.fromEntries(state.map((z, i) => [bits(i, doc.qubits), z.re * z.re + z.im * z.im]).filter(([, p]) => (p as number) > TINY))
}

/** One placed gate in words; for controlled gates it says which wires are controls. */
function describe(i: { name: string; wires: number[]; params: number[]; clbit?: number }): string {
  const q = (ws: number[]) => ws.map(w => `q${w}`).join(', ')
  const { title, controls } = gateInfo(i.name)
  const angle = i.params.length ? ` (${formatAngle(i.params[0])})` : ''
  if (i.name === 'measure') return `${title} on q${i.wires[0]}, into c${i.clbit}`
  if (i.name === 'cx' || i.name === 'ccx') return `${title}: ${controls === 1 ? 'control' : 'controls'} ${q(i.wires.slice(0, controls))}, target ${q(i.wires.slice(controls))}`
  return `${title}${angle} on ${q(i.wires)}`
}

export function renderExamples(): string {
  const out: string[] = ['# Examples', '', 'Generated by `apps/web/src/docgen.ts` from the simulator; do not edit by hand (see the end of this page).', '']
  out.push(
    'Each example is in the **Examples** menu of the editor and, with the maths, in the Learn view. For each one this page gives the gates in order, ' +
      'the equivalent `qclearn` code, the exact probabilities, and what **Run** reports. ' +
      'Run draws random samples, so the counts you see differ a little from run to run; the percentages below are exact and the counts are expectations for 1,024 shots (the default).',
    '',
    'Bit strings of the state are read with the **rightmost bit as q0**. In the counts of a circuit with measure gates the bits are the classical wires (the editor draws them below the qubits) and the **rightmost bit is c0**.',
    '',
  )
  for (const e of EXAMPLES) {
    const doc = e.doc
    const columns = Math.max(...doc.items.map(i => i.column)) + 1
    out.push(`## ${e.name}`, '', e.about, '')
    out.push(`${doc.qubits} qubit${doc.qubits === 1 ? '' : 's'}, ${doc.items.length} gates, ${columns} column${columns === 1 ? '' : 's'}. Editor id: \`${e.id}\`.`, '')
    out.push('Gates in order (each line is one column; gates on the same line act at the same time):', '')
    for (let c = 0; c < columns; c++) {
      const here = doc.items.filter(i => i.column === c).sort((a, b) => a.wires[0] - b.wires[0])
      if (!here.length) continue
      out.push(`${c + 1}. ${here.map(describe).join('; ')}`)
    }
    out.push('', '```js', "import { QuantumCircuit, Simulator } from 'qclearn'", '', codeFor(doc), '```', '')
    const exact = exactProbabilities(doc)
    const measured = doc.items.filter(i => i.name === 'measure').length
    const final = stateAt({ ...doc, items: doc.items.filter(i => i.name !== 'measure') }, columns).state!
    if (doc.qubits <= 3) out.push(`State before any measurement (global phase removed): \`${stateText(final, doc.qubits)}\``, '')
    out.push('Exact probability of each state of the qubits before measurement (this is the State probabilities list in Results):', '', '| State | Probability |', '| --- | --- |')
    const rows = Object.entries(exact).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    for (const [key, p] of rows) out.push(`| \`${key}\` | ${percent(p)} |`)
    out.push('')
    const counts = countProbabilities(doc, exact)
    out.push(
      measured
        ? `What Run reports as counts (one bit for each classical wire, c0 on the right), expected with ${shots} shots:`
        : `What Run reports as counts (no measure gates, so every qubit is measured at the end), expected with ${shots} shots:`,
      '',
      '| Counts key | Probability | Expected count |',
      '| --- | --- | --- |',
    )
    for (const [key, p] of Object.entries(counts)) out.push(`| \`${key}\` | ${percent(p)} | ${expected(p)} |`)
    out.push('')
  }
  out.push(
    '## Keeping this page correct',
    '',
    'The probabilities come from the exact state vector, not from sampling, and the code blocks are generated from the same circuits the editor loads. `docs.test.ts` fails if this file differs from the output, runs each code block and checks it gives the same probabilities, and samples every example to check the counts above. Regenerate with `UPDATE_DOCS=1 npm test`.',
    '',
  )
  return out.join('\n')
}

/** Every gate the qclearn library has, from its own table. */
export function renderLibraryGates(): string {
  const out = ['# Gates in qclearn', '', 'Generated from the library\'s own gate table by `apps/web/src/docgen.ts`; do not edit by hand.', '']
  out.push(
    'A circuit method takes the angles first, then the wires, as in Qiskit: `qc.rx(theta, qubit)`, `qc.cp(theta, control, target)`, `qc.ccx(control1, control2, target)`. ' +
      'Gates without a method here can be added with `qc.append(new SomeGate(...), [wires])`; the class is in the last column. ' +
      'The editor offers only the gates in the [gate reference](gates.md).',
    '',
    '| Gate | Qubits | Angles | Circuit method | Class |',
    '| --- | --- | --- | --- | --- |',
  )
  for (const spec of STANDARD_GATES.values()) {
    out.push(`| \`${spec.name}\` | ${spec.numQubits} | ${spec.params.length ? spec.params.join(', ') : 'none'} | ${spec.method ? `\`qc.${spec.method}(...)\`` : 'none'} | \`${spec.className}\` |`)
  }
  out.push('')
  return out.join('\n')
}
