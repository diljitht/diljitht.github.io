# QCLearn Stage 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Qiskit-compatible JavaScript library (circuits, all standard gates, state vector simulation, export) and a drag-and-drop website built on it.

**Architecture:** npm workspace with `packages/qclearn` (library, no runtime dependencies) and `apps/web` (React, static). Real Qiskit is used only in development, to write reference files that the JavaScript tests compare against.

**Tech Stack:** Node 26, TypeScript, Vitest 5, Vite 8, React 19, @dnd-kit/core 6, Testing Library, Playwright. Reference tooling: Python 3.15, qiskit 2.6.3, qiskit_qasm3_import.

**Spec:** `docs/superpowers/specs/2026-12-15-qclearn-web-design.md`

## Global Constraints

- Compatibility target is Qiskit 2.6.x. Public class, method and argument names, argument order and qubit ordering (little-endian) match Qiskit, in snake_case.
- Amplitudes and matrices equal Qiskit within `1e-10`, including global phase. Counts match in distribution only.
- Anything not implemented throws an `Error` that names it. Never approximate silently.
- `packages/qclearn` has no runtime dependencies and imports nothing from the browser or Node.
- Stage 1 simulates at most 24 qubits; shots 1-100000, default 1024.
- The site is static files; nothing the user builds leaves the browser.
- The site shows: `Compatible with Qiskit. Not affiliated with or endorsed by IBM.` Code adapted from Qiskit keeps its Apache-2.0 notice.
- Commands use Git Bash. Reference Python is `.venv/Scripts/python`. Reference files are committed, so `npm test` needs no Python.

## Decisions this plan adds to the design

- OpenQASM export is version 3. OpenQASM 2 is listed as planned.
- `barrier` and `measure_all` are in stage 1; `mcx`, `mcp`, `ms`, `mcrx`, `initialize`, `unitary`, `pauli` are stage 2.
- Exported Python runs on Qiskit's built-in `BasicSimulator`, so it needs only `pip install qiskit`.

## Review Focus

1. Opening a broken, hand-edited or huge saved file shows a message and keeps the current circuit (Task 7).
2. A heavy run (24 qubits) can be cancelled and the page stays usable (Task 9).
3. Editing during or after a run never leaves old results looking current (Task 9).
4. Bad library input (repeated wire in one gate, index out of range, `NaN` angle) throws and leaves the circuit unchanged (Task 2).
5. Many mid-circuit measurements on many qubits do not exhaust memory (Task 4).

## Files

| Path | Responsibility |
|---|---|
| `packages/qclearn/src/complex.ts` | Complex numbers |
| `packages/qclearn/src/gates.ts` | Table of standard gates and their gate classes |
| `packages/qclearn/src/circuit.ts` | Bits, registers, `QuantumCircuit` |
| `packages/qclearn/src/statevector.ts`, `kernels.ts` | `Statevector` and in-place gate application |
| `packages/qclearn/src/simulator.ts`, `random.ts` | Run, job, result, seeded random numbers |
| `packages/qclearn/src/export/{python,qasm3}.ts` | Text export |
| `packages/qclearn/test/fixtures/*.json` | Reference results from Qiskit |
| `tools/make_fixtures.py`, `tools/check_exports.py`, `tools/make_coverage.py` | Development-only Qiskit scripts |
| `apps/web/src/document.ts`, `files.ts` | Editor state, undo, save/open |
| `apps/web/src/components/*` | Palette, canvas, inspector, results, code |
| `apps/web/src/run.worker.ts`, `runner.ts` | Simulation off the page thread |

---

### Task 1: Workspace, gate table and reference gates

**Files:** Create `package.json` (workspaces), `.gitignore` (add `node_modules/`, `.venv/`, `dist/`, `test-results/`), `tools/requirements.txt`, `tools/make_fixtures.py`, `packages/qclearn/{package.json,tsconfig.json,src/{complex,gates,index}.ts}`; test `packages/qclearn/test/gates.test.ts`.

**Interfaces — Produces:**
- `type Complex = { re: number; im: number }`; `type Matrix = Complex[][]` (little-endian, row-major)
- `interface GateSpec { name: string; className: string; numQubits: number; params: string[]; method: string | null; matrix(params: number[]): Matrix }`
- `STANDARD_GATES: ReadonlyMap<string, GateSpec>`; one exported class per gate (`new RXGate(theta)`), each extending `Instruction { name; numQubits; numClbits; params: number[] }`

The 51 unitary entries (`name(params) x wires`); `measure`, `reset`, `delay` are instructions, not table matrices:
- 1 wire: `h x y z s sdg t tdg sx sxdg id`; `rx(theta) ry(theta) rz(phi) p(theta) r(theta,phi) u(theta,phi,lam) u1(lam) u2(phi,lam) u3(theta,phi,lam)`
- 2 wires: `cx cy cz ch cs csdg csx swap iswap dcx ecr`; `cp crx cry crz cu1 rxx ryy rzz rzx (theta)`; `cu(theta,phi,lam,gamma) cu3(theta,phi,lam) xx_minus_yy(theta,beta) xx_plus_yy(theta,beta)`
- 3 wires: `ccx ccz cswap rccx`; 4 wires: `c3sx rcccx`; 0 wires: `global_phase(phase)`

`method` is the `QuantumCircuit` method name, or `null` for `c3sx cu1 cu3 u1 u2 u3 xx_minus_yy xx_plus_yy global_phase`.

- [ ] **Step 1:** Create the workspace and `.venv` (`py -3.15 -m venv .venv`; `tools/requirements.txt` pins `qiskit==2.6.3`, `qiskit_qasm3_import`).
- [ ] **Step 2:** Write `make_fixtures.py`: from `get_standard_gate_name_mapping()`, for each unitary gate write name, `base_class.__name__`, wire count, and `Operator` matrices for 3 parameter sets (seeded angles, including `0` and `-pi`) to `gates.json`. Run it.
- [ ] **Step 3: Write the failing tests**

```ts
test('table lists exactly the gates Qiskit has', () => {
  expect([...STANDARD_GATES.keys()].sort()).toEqual(fixtures.gates.map(g => g.name).sort())
})
test.each(fixtures.gates)('$name matches Qiskit', g => {
  const spec = STANDARD_GATES.get(g.name)!
  expect([spec.className, spec.numQubits]).toEqual([g.className, g.numQubits])
  for (const c of g.cases) expectMatrixClose(spec.matrix(c.params), c.matrix, 1e-10)
})
```

- [ ] **Step 4:** `npm test -w qclearn`; expected FAIL.
- [ ] **Step 5:** Implement `complex.ts` and `gates.ts`. Run; expected PASS. Commit `feat(qclearn): standard gates`.

### Task 2: QuantumCircuit

**Files:** Create `src/circuit.ts`; test `test/circuit.test.ts`.

**Interfaces — Consumes:** Task 1. **Produces:**
- `QuantumRegister(size, name?)`, `ClassicalRegister(size, name?)`, `Qubit`, `Clbit`; `type QubitSpec = number | Qubit | QuantumRegister | QubitSpec[]` (same for clbits)
- `new QuantumCircuit()`, `(numQubits, numClbits?)`, `(...registers)`; fields `qubits`, `clbits`, `qregs`, `cregs`, `data: CircuitInstruction[]` (`{operation: Instruction; qubits: Qubit[]; clbits: Clbit[]}`), `global_phase`, `num_qubits`, `num_clbits`
- A method per table gate with `method`, angles first then wires (`cx(control, target)`, `rx(theta, qubit)`, `cu(theta, phi, lam, gamma, control, target)`)
- `measure(q, c)`, `measure_all()`, `reset(q)`, `delay(duration, q?, unit = 'dt')`, `barrier(...q)`, `append(op, qargs, cargs?)`, `find_bit(bit).index`, `copy()`; all gate methods return `this`
- `class QiskitError extends Error`

- [ ] **Step 1: Write the failing tests**

```ts
test('records instructions in order with wires', () => {
  const qc = new QuantumCircuit(2, 2); qc.h(0); qc.cx(0, 1)
  expect(qc.data.map(i => [i.operation.name, i.qubits.map(q => qc.find_bit(q).index)]))
    .toEqual([['h', [0]], ['cx', [0, 1]]])
})
test('broadcasts like Qiskit', () => {
  const qc = new QuantumCircuit(3, 3); qc.h([0, 1]); qc.cx(0, [1, 2]); qc.measure([0, 1, 2], [0, 1, 2])
  expect(qc.data).toHaveLength(7)
})
test('measure_all adds a register called meas', () => {
  const qc = new QuantumCircuit(2); qc.measure_all()
  expect(qc.cregs.map(r => r.name)).toEqual(['meas'])
  expect(qc.data.map(i => i.operation.name)).toEqual(['barrier', 'measure', 'measure'])
})
test.each([
  (qc: QuantumCircuit) => qc.cx(1, 1),
  (qc: QuantumCircuit) => qc.h(2),
  (qc: QuantumCircuit) => qc.h(0.5 as number),
  (qc: QuantumCircuit) => qc.rx(NaN, 0),
  (qc: QuantumCircuit) => qc.measure([0, 1], [0]),
  (qc: QuantumCircuit) => qc.cx([0, 1], [0, 1, 0]),
])('bad input throws and changes nothing', bad => {
  const qc = new QuantumCircuit(2, 2)
  expect(() => bad(qc)).toThrow(QiskitError)
  expect(qc.data).toHaveLength(0)
})
```

Also: a negative index counts from the end, as in Qiskit (`h(-1)` is the last wire); two registers with one name throw.

- [ ] **Step 2:** Run; expected FAIL. **Step 3:** Implement; validate every broadcast target before appending any. **Step 4:** Run; expected PASS. Commit `feat(qclearn): circuits`.

### Task 3: Statevector

**Files:** Create `src/statevector.ts`, `src/kernels.ts`; modify `make_fixtures.py` (add `circuits.json`); test `test/statevector.test.ts`.

**Interfaces — Produces:**
- `Statevector.from_instruction(qc): Statevector`; `.data: Complex[]`, `.num_qubits`, `.probabilities(): number[]`, `.probabilities_dict(): Record<string, number>`
- `applyInstruction(re: Float64Array, im: Float64Array, op: Instruction, wires: number[]): void`

- [ ] **Step 1:** Extend the script: 300 seeded random circuits (1-6 qubits, up to 30 gates from the whole table, non-zero `global_phase` in some) with their `Statevector` amplitudes. Run it.
- [ ] **Step 2: Write the failing tests:** every fixture circuit rebuilt with `append` matches amplitudes within `1e-10`; `h(0); cx(0,1)` gives `probabilities_dict()` close to `{'00': .5, '11': .5}` (missing keys count as 0); `x(0)` on 2 qubits gives `{'01': 1}`; a circuit with `measure` or `reset` throws `QiskitError`; 25 qubits throws with `24` in the message.
- [ ] **Step 3:** Run; expected FAIL. Implement: a general k-wire kernel, plus fast paths for diagonal, permutation and controlled gates that the same fixtures cover. `delay`, `barrier`, `id` do nothing.
- [ ] **Step 4:** Run; expected PASS. Commit `feat(qclearn): statevector`.

### Task 4: Simulator

**Files:** Create `src/simulator.ts`, `src/random.ts`; test `test/simulator.test.ts`.

**Interfaces — Produces:** `new Simulator().run(qc, { shots?: number; seed_simulator?: number }): Job`; `job.result(): Result`; `result.get_counts(): Record<string, number>`

Counts keys follow Qiskit: each classical register is a bit string (highest bit leftmost), registers separated by a space, last-added register leftmost; unwritten bits are `0`.

- [ ] **Step 1: Write the failing tests**
  - Bell with `measure`: keys ⊆ `00, 11`, total = shots, each within 5 standard deviations of half for 100000 shots.
  - Registers `a` (1 bit) then `b` (2 bits), `x(0)`, `measure(0, a[0])`, `measure(0, b[1])`: `{'10 1': shots}`.
  - Same seed gives the same counts; different seeds differ.
  - `h, measure(0,0), h, measure(0,1)`: all four outcomes, each near a quarter.
  - `x(0); reset(0); measure(0,0)`: all `0`.
  - 20 qubits, 40 mid-circuit `h`+`measure` rounds, 1000 shots finishes and totals 1000.
  - A circuit with no `measure` throws `QiskitError` from `get_counts()`; shots 0 and 100001 throw.
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Implement. Terminal measurements: simulate once and sample. Otherwise split shots at each `measure`/`reset` instead of looping over shots:

```ts
// run(state, position, shots): advance to the next measure/reset.
// p1 = probability of 1; ones = binomial(shots, p1) from the seeded generator.
// If both ones and shots-ones are > 0: copy the state for the SMALLER branch and recurse;
// keep the original for the larger branch and continue in the same loop.
// At most log2(shots)+1 states exist at once.
```

- [ ] **Step 4:** Run; expected PASS. Commit `feat(qclearn): simulator`.

### Task 5: Python and OpenQASM 3 export

**Files:** Create `src/export/python.ts`, `src/export/qasm3.ts`, `tools/check_exports.py`; test `test/export.test.ts`.

**Interfaces — Produces:** `to_python(qc, { shots?: number }): string`; `qasm3.dumps(qc): string`

- [ ] **Step 1: Write the failing tests:** Python output for a Bell circuit contains `qc.h(0)`, `qc.cx(0, 1)`, `BasicSimulator`, `shots=1024` and the line `In results the rightmost bit is q0.`; a `c3sx` exports as `qc.append(C3SXGate(), [0, 1, 2, 3])` with its import; register names that are not identifiers never reach the Python source as code. `check_exports.py` reads a folder of exported files plus expected amplitudes, loads each (`exec` for Python, `qiskit.qasm3.loads` for QASM) and compares: Python exactly, QASM up to global phase.
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Implement. Generate variable names (`qr0`, `cr0`) and pass the user's register name only as a JSON-escaped string. QASM emits `include "stdgates.inc"` and a `gate` definition for every gate that file lacks.
- [ ] **Step 4:** `npm run check:exports` (writes exports for 100 fixture circuits and every gate, then runs the script); expected `all exports match`. Commit `feat(qclearn): export`.

### Task 6: Coverage list and speed

**Files:** Create `tools/make_coverage.py`, `packages/qclearn/COVERAGE.md`, `packages/qclearn/bench/run.ts`; test `test/coverage.test.ts`.

- [ ] **Step 1: Write the failing test:** every row marked `done` names something the library exports or a `QuantumCircuit` / `Statevector` member; every public `QuantumCircuit` member of Qiskit has a row with `done`, `stage 2`-`stage 5`, `not planned` (real IBM hardware) or `not possible`.
- [ ] **Step 2:** Generate rows from the public names of `qiskit.circuit`, `qiskit.circuit.library`, `QuantumCircuit`, `quantum_info`, `transpiler`, `primitives`, `qasm2`, `qasm3`, with statuses kept in a table inside the script. Run the test; expected PASS.
- [ ] **Step 3:** Benchmark 20 qubits, 200 mixed gates, 1024 shots; expected under 2000 ms. If slower, profile and improve the kernels before going on; record the time in the commit message. Commit `docs(qclearn): coverage and benchmark`.

### Task 7: Editor state and files

**Files:** Scaffold `apps/web` (Vite `react-ts`); create `src/document.ts`, `src/files.ts`; test `src/document.test.ts`.

**Interfaces — Consumes:** Task 2. **Produces:**
- `type Placement = { id: string; column: number; name: string; wires: number[]; params: number[]; clbit?: number }`; `type Doc = { qubits: number; items: Placement[] }`
- `place(doc, name, wire, column)`, `move(doc, id, wire, column)`, `moveWire(doc, id, index, wire)`, `remove(doc, id)`, `setParam(doc, id, index, value)`, `addWire(doc)`, `removeWire(doc, wire)`: all return `Doc` (the same object when refused)
- `toCircuit(doc): QuantumCircuit`; `useHistory(initial)` with `set, undo, redo`; `serialize(doc): string`; `parse(text): Doc` (throws)

- [ ] **Step 1: Write the failing tests:** multi-wire gates take neighbouring wires from the drop, shifted to fit; a gate needing more wires than exist is refused; an occupied column pushes right; removing a wire drops its gates and renumbers; dropping one end onto another swaps them; `toCircuit` orders by column then wire; `parse(serialize(d))` equals `d`; `parse` throws for non-JSON, unknown gate, wire out of range, 25 qubits, more than 1000 items, overlapping items; undo/redo.
- [ ] **Step 2:** Run; expected FAIL. **Step 3:** Implement. Saved file: `{"format":"qclearn","version":1,...doc}`; default 2 wires; rotation default π/2. **Step 4:** Run; expected PASS. Commit `feat(web): editor state`.

### Task 8: Editor interface

**Files:** Create `src/components/{Palette,Canvas,Inspector}.tsx`, `src/help.ts`, `src/App.tsx`, `src/styles.css`; test `src/App.test.tsx`. Use the frontend-design skill.

**Interfaces — Consumes:** Task 7, `STANDARD_GATES`. **Produces:** cells with accessible name `wire q{n} column {c}`; placed gates `{NAME} gate on q{n}`; `help: Record<string, {title: string; text: string}>` covering every placeable gate.

- [ ] **Step 1: Write the failing tests:** choosing Hadamard then clicking a cell places it and shows help containing `equal mix of 0 and 1`; Ctrl+Z removes it; Delete removes the selection; `+ wire` and `remove wire q2`; an `rx` angle field shows `0.5` (× π) and setting `1` stores π; every palette gate has help text.
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Implement. Palette is grouped (Basic first; the rest under More, with search) and built from the gate table plus `measure`, `reset`, `barrier`. Gates and control dots drag with mouse and touch; click-to-place also works from the keyboard. Light and dark follow the system.
- [ ] **Step 4:** Run; expected PASS. Commit `feat(web): editor`.

### Task 9: Run, results, code, files and examples

**Files:** Create `src/run.worker.ts`, `src/runner.ts`, `src/components/{Results,CodePanel}.tsx`, `src/examples.ts`; test `src/run.test.tsx`.

**Interfaces — Produces:** `createRunner(): { run(doc: Doc, shots: number): Promise<RunResult>; cancel(): void }`; `RunResult = { counts; probabilities: Record<string, number> | null; note: string | null; autoMeasured: boolean }`. Tests inject a fake runner.

- [ ] **Step 1: Write the failing tests:** counts and `rightmost bit is q0` appear after Run; an edit replaces them with `Run again to see results` and a late result is ignored; Cancel stops a held run and Run works again; a failed run shows its message; code panel switches between Python and OpenQASM and follows edits; a bad file shows `That file isn't a valid QCLearn circuit.` and keeps the gates; the four examples (Superposition, Entangled pair, GHZ, Interference) pass `parse` and can be undone; the affiliation line is shown.
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Implement. Cancel terminates the worker and starts a new one. With no measure gate, run `measure_all` on a copy and say so. Probabilities show for 10 qubits or fewer without mid-circuit measure or reset, otherwise a note says why. Export downloads `qclearn_circuit.py` or `.qasm`; save/open use `.qclearn.json`. Keep the current circuit in `localStorage` so a reload doesn't lose it.
- [ ] **Step 4:** Run; expected PASS. Commit `feat(web): run, export, files`.

### Task 10: End to end and README

**Files:** Create `apps/web/playwright.config.ts`, `apps/web/e2e/qclearn.spec.ts`, `README.md`.

- [ ] **Step 1:** Test against the production build: drag (real mouse) Hadamard to q0 and CNOT after it, Run, assert only `00` and `11`, export Python, run it with `.venv/Scripts/python`, assert exit 0 and both outcomes.
- [ ] **Step 2:** `npm run build && npm run e2e`; expected PASS.
- [ ] **Step 3:** `README.md`: what it is, setup, tests, regenerating reference files, hosting `apps/web/dist` as static files, limits, the coverage list, licence notes.
- [ ] **Step 4:** Run everything (`npm test`, `npm run check:exports`, `npm run e2e`), try the built site in a browser, commit `test: end to end; docs: readme`.
