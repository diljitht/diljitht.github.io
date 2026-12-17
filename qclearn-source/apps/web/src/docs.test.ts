/// <reference types="node" />
import { describe, expect, test } from 'vitest'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { QuantumCircuit, Statevector } from 'qclearn'
import * as qclearn from 'qclearn'
import { EXAMPLES } from './examples.ts'
import { MAX_CLBITS, MAX_ITEMS, MAX_QUBITS, PLACEABLE } from './document.ts'
import { MAX_FILE_BYTES } from './files.ts'
import { gateInfo } from './help.ts'
import { stateAt } from './state.ts'
import { execute } from './execute.ts'
import { codeFor, countProbabilities, exactProbabilities, renderExamples, renderGates, renderLibraryGates, stateText } from './docgen.ts'

const file = (name: string) => new URL(`../../../docs/${name}`, import.meta.url)
const normal = (s: string) => s.replace(/\r\n/g, '\n')

function check(name: string, expected: string) {
  if (process.env.UPDATE_DOCS) writeFileSync(file(name), expected)
  expect(existsSync(file(name)), `${name} is missing; run UPDATE_DOCS=1 npm test`).toBe(true)
  expect(normal(readFileSync(file(name), 'utf8')), `${name} is out of date; run UPDATE_DOCS=1 npm test`).toBe(expected)
}

describe('generated documents are in step with the simulator', () => {
  test('docs/gates.md', () => check('gates.md', renderGates()))
  test('docs/examples.md', () => check('examples.md', renderExamples()))
  test('docs/qclearn-gates.md', () => check('qclearn-gates.md', renderLibraryGates()))
})

describe('the generated text is right, checked independently of the generator', () => {
  const gates = renderGates()
  const examples = renderExamples()

  test('known gate facts', () => {
    expect(gates).toContain('| `|0⟩` | `(|0⟩ + |1⟩)/√2` |') // H|0>
    expect(gates).toContain('| `|1⟩` | `(|0⟩ − |1⟩)/√2` |') // H|1>
    expect(gates).toContain('| `|0⟩` | `|1⟩` |') // X|0>
    expect(gates).toContain('| `|1⟩` | `−|1⟩` |') // Z|1>
    expect(gates).toContain('| `|1⟩` | `i|1⟩` |') // S|1>
    expect(gates).toContain('| `|1⟩` | `e^(iπ/4)|1⟩` |') // T|1>
    expect(gates).toContain('| `|0⟩` | `(|0⟩ − i|1⟩)/√2` |') // RX(π/2)|0>
    expect(gates).toContain('| `|0⟩` | `(|0⟩ + |1⟩)/√2` |') // RY(π/2)|0>
    expect(gates).toContain('| `|01⟩` | `|11⟩` |') // CX: control q0 = 1 flips q1
    expect(gates).toContain('| `|10⟩` | `|10⟩` |') // CX: control q0 = 0 does nothing
    expect(gates).toContain('| `|11⟩` | `−|11⟩` |') // CZ
    expect(gates).toContain('| `|01⟩` | `|10⟩` |') // SWAP
    expect(gates).toContain('| `|011⟩` | `|111⟩` |') // CCX: controls q0, q1 both 1 flip q2
    expect(gates).toContain('| `|001⟩` | `|001⟩` |') // CCX: only one control set
  })

  test('stateText is exact and refuses rounded amplitudes', () => {
    const r = Math.SQRT1_2
    expect(stateText([{ re: r, im: 0 }, { re: 0, im: -r }], 1)).toBe('(|0⟩ − i|1⟩)/√2')
    expect(stateText([{ re: 0, im: 1 }, { re: 0, im: 0 }], 1)).toBe('|0⟩') // global phase removed
    expect(stateText([{ re: 0.5, im: 0 }, { re: 0.5, im: 0 }, { re: 0.5, im: 0 }, { re: -0.5, im: 0 }], 2)).toBe('(|00⟩ + |01⟩ + |10⟩ − |11⟩)/2')
    expect(() => stateText([{ re: 0.3511, im: 0 }, { re: 0.9363, im: 0 }], 1)).toThrow()
    expect(stateText([{ re: 0, im: 1 }, { re: 0, im: 0 }], 1, true)).toBe('i|0⟩') // kept when asked
  })

  test('the examples page states the textbook results', () => {
    expect(examples).toContain('`(|00⟩ + |11⟩)/√2`') // Bell
    expect(examples).toContain('`(|000⟩ + |111⟩)/√2`') // GHZ
    expect(examples).toContain('| `101` | 94.5313% |') // Grover on 3 qubits: sin²(5θ) with sin θ = 1/√8
    expect(examples).toContain('| `11` | 100% |') // Grover on 2 qubits
  })
})

describe.each(EXAMPLES.map(e => [e.id, e] as const))('example %s', (_, e) => {
  test('the code shown builds the same circuit', () => {
    const build = new Function('QuantumCircuit', `${codeFor(e.doc)}\nreturn qc`)
    const qc: QuantumCircuit = build(QuantumCircuit)
    const unmeasured = new QuantumCircuit(e.doc.qubits)
    for (const inst of qc.data) if (inst.operation.name !== 'measure') unmeasured.append(inst.operation, inst.qubits.map(q => qc.find_bit(q).index))
    const shown = Statevector.from_instruction(unmeasured).probabilities_dict()
    const exact = exactProbabilities(e.doc)
    for (const key of new Set([...Object.keys(shown), ...Object.keys(exact)])) expect(shown[key] ?? 0, key).toBeCloseTo(exact[key] ?? 0, 9)
  })

  test('the probabilities shown are the ones the editor computes', () => {
    const run = execute(e.doc, 1000).probabilities!
    const exact = exactProbabilities(e.doc)
    for (const key of new Set([...Object.keys(run), ...Object.keys(exact)])) expect(run[key] ?? 0, key).toBeCloseTo(exact[key] ?? 0, 9)
  })

  test('the counts shown match what Run produces', () => {
    const shots = 20000
    const { counts } = execute(e.doc, shots)
    const expected = countProbabilities(e.doc, exactProbabilities(e.doc))
    expect(Object.values(expected).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9)
    expect(Object.keys(counts).sort()).toEqual(Object.keys(expected).sort())
    for (const [key, p] of Object.entries(expected)) expect(Math.abs(counts[key] / shots - p), key).toBeLessThan(5 * Math.sqrt(Math.max(0, p * (1 - p)) / shots) + 1e-9)
  })
})

/** The ```js blocks of a document, each with the output its `// →` comments promise. */
function blocks(text: string): { code: string; expected: string[]; line: number }[] {
  const found: { code: string; expected: string[]; line: number }[] = []
  const pattern = /```js\n([\s\S]*?)```/g
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
    const code = m[1]
    found.push({ code, expected: [...code.matchAll(/\/\/ → (.*)$/gm)].map(x => x[1]), line: text.slice(0, m.index).split('\n').length })
  }
  return found
}

function runBlock(code: string): string[] {
  const names = [...code.matchAll(/import \{([^}]*)\} from 'qclearn'/g)].flatMap(x => x[1].split(',').map(n => n.trim()).filter(Boolean))
  const logged: string[] = []
  const log = (...args: unknown[]) => logged.push(args.map(a => (typeof a === 'string' ? a : String(a))).join(' '))
  const body = code.replace(/import \{[^}]*\} from 'qclearn'\n/g, '')
  const qw = qclearn as Record<string, unknown>
  new Function(...names, 'console', body)(...names.map(n => qw[n]), { log })
  return logged
}

describe('docs/library.md', () => {
  const text = normal(readFileSync(file('library.md'), 'utf8'))
  const found = blocks(text)

  test('has code blocks', () => expect(found.length).toBeGreaterThanOrEqual(15))

  test.each(found.map(b => [`line ${b.line}`, b] as const))('the code block at %s prints what it says', (_, b) => {
    expect(b.expected.length, 'a block with no promised output proves nothing').toBeGreaterThan(0)
    expect(runBlock(b.code)).toEqual(b.expected)
  })

  test('links to the other pages exist', () => {
    for (const m of text.matchAll(/\]\(([a-z-]+\.md)\)/g)) expect(existsSync(file(m[1])), m[1]).toBe(true)
  })
})

describe('docs/guide.md', () => {
  const text = normal(readFileSync(file('guide.md'), 'utf8'))

  test('the on-screen messages it quotes exist in the program', () => {
    const sources = ['App.tsx', 'execute.ts', 'files.ts', 'components/Results.tsx', 'components/Inspector.tsx']
      .map(f => readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'))
      .join('\n')
    const table = text.slice(text.indexOf('## Messages you may see'), text.indexOf('## Limits'))
    const messages = [...table.matchAll(/^\| `(.+?)` \|/gm)].map(m => m[1])
    expect(messages.length).toBeGreaterThanOrEqual(6)
    for (const message of messages) expect(sources.includes(message.replace('1000', '${MAX_ITEMS}').replace('8 classical wires', '${MAX_CLBITS} classical wires').replace('8 wires', '${MAX_QUBITS} wires')) || sources.includes(message) || sources.includes(message.replace(/'/g, "\\'")), message).toBe(true)
    for (const quoted of [...text.matchAll(/\*([A-Z][^*]+?)\*/g)].map(m => m[1]).filter(q => /^(No measure gates|The circuit changed|Type a number|In each result|In the counts the rightmost)/.test(q)))
      expect(sources.includes(quoted.replace(/\.$/, '')) || sources.includes(quoted), quoted).toBe(true)
  })

  test('the limits it states are the program\'s limits', () => {
    expect(MAX_QUBITS).toBe(8)
    expect(MAX_ITEMS).toBe(1000)
    expect(MAX_FILE_BYTES).toBe(1_000_000)
    expect(MAX_CLBITS).toBe(8)
    expect(text).toContain('| Wires | 8 |')
    expect(text).toContain('| Classical wires | 8 |')
    expect(text).toContain('| Gates in a circuit | 1,000 |')
    expect(text).toContain('| Shots | 1 to 100,000 |')
    expect(text).toContain('| File size to open | 1 MB |')
    expect(text).toContain('default 1024')
  })

  test('the Bell pair walk-through states are what the simulator makes', () => {
    const bell = EXAMPLES.find(e => e.id === 'entangled-pair')!.doc
    const before = stateText(stateAt(bell, 1).state!, 2)
    const after = stateText(stateAt(bell, 2).state!, 2)
    expect(text).toContain(`Before the CX the state is \`${before}\`, and after it \`${after}\``)
  })

  test('every gate in the palette is named, and every link works', () => {
    for (const name of PLACEABLE) expect(text, name).toContain(gateInfo(name).symbol === '|0⟩' ? 'Reset' : gateInfo(name).symbol === '┆' ? 'barrier' : gateInfo(name).symbol)
    for (const m of text.matchAll(/\]\(([a-z-]+\.md)(#[a-z-]+)?\)/g)) expect(existsSync(file(m[1])), m[1]).toBe(true)
  })
})
