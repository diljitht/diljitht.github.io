# Beginner removal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Remove every advanced feature from the website and the `qclearn` library so what is left is a beginner's editor and a small library.

**Architecture:** Delete from the outside in. The website goes first (it only uses a small slice of the library), then the library in layers so every task ends with a green build: noise stack, exports and primitives, operators and Paulis, control flow and custom gates, then parameters. A pinned test of the library's public names and of the website's palette and Tools panel proves what is kept.

**Tech Stack:** TypeScript (Node runs it directly), React 19, Vite, Vitest, Playwright. Python/Qiskit only for dev-time fixtures of what stays.

**Spec:** `docs/superpowers/specs/2026-12-18-qclearn-beginner-removal-design.md`

## Global Constraints

- Work only on branch `beginner-removal`; never on `main`; commit per task, messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Kept palette: `h x y z s t rx ry rz cx cz swap ccx measure reset barrier`. Rotations take plain numbers.
- Kept library: complex, errors, instruction, standard gates, circuit, kernels, statevector, simulator (statevector, shots, measure, reset), random sampling.
- `MAX_QUBITS = 8` (library and website), panel layout, undo/redo, drag and drop, the State panel and Q-sphere are unchanged.
- No dead code: delete the tests, fixtures, scripts and docs that only served a removed feature.
- A saved file containing a removed feature (custom gates, angles, conditions, noise, observables, a removed gate) is refused with `That file isn't a valid QCLearn circuit.`
- Each task ends with: `npm test`, `npm run typecheck` green (e2e in Task 1 and Task 6).

## Review Focus

- A saved circuit from before (version 1–3) that only uses kept gates still opens; one with any removed feature is refused, never half-loaded.
- A browser that has an old `qclearn` local-storage document using removed features starts empty with a backup, not a crash.
- The library's public names are exactly the kept list: nothing removed still exported, nothing the website needs missing.
- Examples, Save/Open round trip, probe/State, Run (counts, probabilities) behave as before for kept gates, including `reset`, `measure` and 8 wires.
- No leftover references: README, scripts, `check:exports`, bench, e2e, comments mentioning noise, angles, Export, Code tab.

---

### Task 1: Website

**Files:**
- Delete: `apps/web/src/components/{Angles,Gates,Expectation,NoisePanel,CodePanel}.tsx`, `apps/web/src/{angles,noise,noisesettings}.ts`, `apps/web/src/{noise.test.tsx,expert.test.ts,expert.test.tsx}`
- Modify: `App.tsx`, `document.ts`, `files.ts`, `execute.ts`, `state.ts`, `StatePanel.tsx`, `Results.tsx`, `Inspector.tsx`, `Palette.tsx`, `run.worker.ts`, `runner.ts`, `help.ts`, `styles.css`, the web tests, `e2e/qclearn.spec.ts`
- Test: `apps/web/src/beginner.test.tsx` (new)

**Interfaces:**
- Consumes: library `QuantumCircuit`, `Simulator`, `Statevector`, `STANDARD_GATES`, `Instruction`, `c`.
- Produces: `Doc = { qubits; items }` (no angles, gates, observables, noise, conditions); `parse(text): Doc`, `serialize(doc): string` (format `qclearn`, version 4); `RunResult` without `purity`/noise; the Tools panel titled "Gate" with no tabs.

- [ ] **Step 1: Write failing tests in `beginner.test.tsx`:** the palette has exactly the 16 kept names (`PLACEABLE` and the rendered chips) and no "More gates"; the Tools panel has no `tablist` and its title is "Gate"; the top bar and panels contain no Noise/Angles/Custom/Expect/Code/Export controls; `parse()` refuses a file with `gates`, `angles`, `observables`, `noise` entries, a `condition` on an item, or a removed gate name, and opens a version 1–3 file that has none (empty arrays/objects count as none); `serialize` then `parse` round-trips; an old local-storage document with a custom gate loads as an empty circuit and is copied to `qclearn-backup`.
- [ ] **Step 2: Run** `npx vitest run src/beginner.test.tsx` in `apps/web`. Expected: FAIL on each.
- [ ] **Step 3: Remove the website features** listed in Files; simplify `Doc` and every helper in `document.ts` that served them (`setAngle`, `makeGate`, `setNoise`, `setObservables`, conditions, `usedNames`, `valuesOf`, `arity` custom-gate branch); `execute.ts` runs the circuit with `Simulator` only; `state.ts` drops `mixedAt`; `StatePanel` drops `MixedPanel`; `Inspector` drops the condition fieldset, custom-gate "What is inside" and the angle field (rotation gates keep a plain number box); `Palette` shows the 16 gates and no custom group or More gates; `App.tsx` drops the tabs, Gate details show directly in Tools titled "Gate". Update the remaining tests (`App.test`, `run.test`, `ports.test`, `probe.test`, `minor.test`, `document.test`, `layoutui.test`) so they pass without the removed controls and delete any that only covered them.
- [ ] **Step 4: Run** `npm test -w qclearn-web` and `npm run typecheck`. Expected: PASS, 0 errors.
- [ ] **Step 5: Update `e2e/qclearn.spec.ts`:** remove the angle, custom-gate, expectation, noise and export flows; keep drag/run, conditional flow removed, state probe, and the layout specs. Run `npm run e2e -w qclearn-web`. Expected: PASS.
- [ ] **Step 6: Commit** `git add -A && git commit -m "refactor(web): remove advanced features from the website"`.

### Task 2: Library — noise stack, exports, primitives

**Files:**
- Delete: `src/{channels,noise,noisy,collapse,densitymatrix,primitives}.ts`, `src/export/` (whole directory); tests `test/{channels,noise,noisy,export,export2,primitives}.test.ts`, `test/{noiserecipe}.ts`; fixtures `channels.json noise.json noisy.json primitives.json`; scripts `tools/{make_channels,make_noise,make_noisy,make_primitives,noise_recipes,write_exports}.*`
- Modify: `src/simulator.ts` (drop noise paths and `Simulator` options that took a noise model), `src/index.ts`, `bench/run.ts`, `tools/check_exports.py`, `package.json` script names if the check no longer checks exports
- Test: `test/surface.test.ts` (new, grows in later tasks)

**Interfaces:**
- Produces: `Simulator.run(circuit, { shots, seed? })`, `Statevector` as before.

- [ ] **Step 1: Write failing test** `surface.test.ts`: `Object.keys(await import('../src/index.ts'))` contains none of `NoiseModel, QuantumError, ReadoutError, depolarizing_error, DensityMatrix, SuperOp, Kraus, Choi, PTM, Estimator, Sampler, noisy_density_matrix, noisy_probabilities, to_python, qasm3`, and still contains `QuantumCircuit, Simulator, Statevector, Instruction, STANDARD_GATES, c`.
- [ ] **Step 2: Run** `npx vitest run test/surface.test.ts` in `packages/qclearn`. Expected: FAIL.
- [ ] **Step 3: Delete the Files, fix the compile errors** (`npm run typecheck`), trim `simulator.ts` and `index.ts`, trim `bench/run.ts` to the plain-simulation timings, and trim `tools/check_exports.py` to what still has fixtures (rename the root script `check:exports` → `check:fixtures` if it no longer checks exports, and update README).
- [ ] **Step 4: Run** `npm test` and `npm run typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `refactor(qclearn): remove noise, exports and primitives`.

### Task 3: Library — operators and Paulis

**Files:**
- Delete: `src/{operators,pauli}.ts`; tests `test/operators.test.ts`; fixture `operators.json`; `tools/make_operators.py`
- Modify: `src/statevector.ts` (drop `expectation_value`, Pauli/operator uses, anything only they used), `src/random.ts` only if now unused, `src/index.ts`, `test/surface.test.ts`
- Test: `test/surface.test.ts`, `test/statevector.test.ts`

- [ ] **Step 1: Extend the surface test:** none of `Pauli, SparsePauliOp, Operator` exported; `Statevector` has no `expectation_value`. **Step 2:** run, expect FAIL. **Step 3:** delete and fix compile errors (keep Statevector evolve, probabilities, sampling, `equiv`, `data`). **Step 4:** `npm test`, `npm run typecheck`, PASS. **Step 5:** commit `refactor(qclearn): remove operators and Paulis`.

### Task 4: Library — control flow and custom gates

**Files:**
- Delete: `src/{controlflow,composite}.ts`; tests `test/{controlflow,composite}.test.ts`; fixture rows for them in `circuits.json`/`stage2.json` via `tools/make_stage2.py` edits
- Modify: `src/{circuit,program,kernels,gate}.ts`, `src/index.ts`, `test/surface.test.ts`, remaining tests
- Test: `test/surface.test.ts`, `test/circuit.test.ts`

**Interfaces:**
- Produces: `QuantumCircuit` without `if_test`, `while_loop`, `for_loop`, `switch`, `to_gate`, `to_instruction`, `compose` into custom gates, `inverse` of composites, `power`, `control` on composites, `unitary` custom matrices if only composites used them (builder rules; keep `measure`, `reset`, `barrier`, `h`…`ccx`, `rx ry rz`, `copy`, `depth`, `count_ops`, `draw` if present).

- [ ] **Step 1: Extend the surface test:** none of `IfElseOp, WhileLoopOp, ForLoopOp, SwitchCaseOp, Gate, CustomGate` exported and the removed `QuantumCircuit` methods are `undefined`. **Step 2:** run, expect FAIL. **Step 3:** delete, simplify `program.ts` to a straight list of operations, drop classical-condition handling from kernels. **Step 4:** `npm test`, `npm run typecheck`, PASS. **Step 5:** commit `refactor(qclearn): remove control flow and custom gates`.

### Task 5: Library — parameters

**Files:**
- Delete: `src/parameter.ts`; `test/parameters.test.ts`; parameter rows in fixtures/scripts
- Modify: `src/{gates,gate,instruction,check,circuit,kernels}.ts`, `index.ts`, `test/surface.test.ts`, remaining tests

**Interfaces:**
- Produces: gate parameters are plain `number`; `Instruction.params: number[]`; `QuantumCircuit.rx(theta: number, q)` etc.

- [ ] **Step 1: Extend the surface test:** `Parameter, ParameterExpression, ParameterVector` not exported; `assign_parameters`, `parameters` undefined on `QuantumCircuit`. **Step 2:** run, expect FAIL. **Step 3:** delete and simplify types. **Step 4:** `npm test` (library + web), `npm run typecheck`, PASS. **Step 5:** commit `refactor(qclearn): remove parameters`.

### Task 6: Leftovers, docs, full checks

**Files:**
- Modify: `README.md`, `package.json` scripts, `tools/requirements.txt` if Aer is no longer needed, comments mentioning removed features, `apps/web/e2e`
- Delete: any remaining unused file found by searching for the removed names

- [ ] **Step 1: Search** (`Grep`) the whole repo, excluding `node_modules`, `.venv`, `docs/superpowers`, for `noise|Noise|Parameter|expectation|to_python|qasm|Estimator|density|angles|Export`; remove or reword every hit that refers to a removed feature.
- [ ] **Step 2: Update README** (what QCLearn is now: a beginner's course editor; library surface; limits; tests; how to run fixtures check).
- [ ] **Step 3: Run** `npm test`, `npm run typecheck`, `npm run check:fixtures` (or whatever Task 2 named it), `npm run bench -w qclearn`, `npm run e2e -w qclearn-web`. Expected: all green.
- [ ] **Step 4: Commit** `docs: describe the beginner editor; remove leftovers`.
