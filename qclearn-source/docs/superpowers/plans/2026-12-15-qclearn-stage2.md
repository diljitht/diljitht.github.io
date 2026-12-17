# QCLearn Stage 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (Native). Steps use checkbox syntax.

**Goal:** Parameters, custom and composite gates, conditions and loops, operators and Paulis, sampler and estimator in the library, plus four "Expert controls" on the website.

**Architecture:** The library stays dependency-free TypeScript. `Instruction.params` widens from `number[]` to `(number | ParameterExpression)[]`; composite gates carry a `definition` circuit that the kernels expand while simulating (no matrices unless needed). The simulator compiles the circuit to a flat program with jumps, so conditions and loops run inside the existing branch-on-outcome walker. One JSON "recipe" format builds the same circuit in Python (real Qiskit, writes fixtures) and in TypeScript, so each feature is checked against Qiskit with a few lines per case.

**Tech Stack:** As stage 1 (TypeScript library, React/Vite site, Vitest, Playwright, Qiskit 2.6.3 in `.venv` for fixtures only).

**Spec:** `docs/superpowers/specs/2026-12-15-qclearn-stage2-design.md` (and the stage 1 web design, which still applies).

## Global Constraints
- Qiskit 2.6.x compatibility: names, argument order, results. Unsupported calls raise `QiskitError` naming the call.
- Statevectors/operators equal Qiskit within 1e-10 including global phase; counts compared as distributions only; compiled/exported circuits equivalent, not gate-identical.
- No runtime dependencies. Simulation stays at most 24 qubits; mid-circuit memory cap stays.
- Operator overloading does not exist in JavaScript: `p.mul(2).add(1)`; Python `with` blocks become callbacks.
- `while_loop` stops with an error after 10,000 rounds. Saved files move to version 2; version 1 still opens.
- Anything written to exports comes only from validated names, numbers and register names in string literals.

## Review Focus
- Unbound parameters reaching the simulator or an export must raise a clear error, never produce NaN output.
- A condition that is never true, a loop with zero rounds, and a `while` that never ends must all behave sensibly (loop cap error).
- Nested bodies using a subset or reordering of the outer bits must map wires correctly in simulation and export.
- `control`, `inverse`, `power` of custom gates must keep global phase right (compare state vectors, not probabilities).
- Estimator/sampler shape broadcasting with empty or mismatched shapes must raise errors, not return partial results.

---

### Task 1: Parameters, and the Qiskit comparison harness
**Files:** Create `packages/qclearn/src/parameter.ts`, `packages/qclearn/test/recipe.ts` (TS builder), `tools/recipes.py` (Python builder + fixture writer), `packages/qclearn/test/fixtures/stage2.json`, `packages/qclearn/test/parameters.test.ts`. Modify `instruction.ts`, `check.ts`, `kernels.ts`, `gates.ts`, `circuit.ts`, `index.ts`.
**Interfaces:**
- Produces: `class ParameterExpression` (`add sub mul div pow neg abs sin cos tan asin acos atan exp log sqrt`, each accepting number|ParameterExpression; `parameters: Set<Parameter>`, `bind(map: Map<Parameter,number|ParameterExpression>)`, `is_real()`, `toString()` matching Qiskit's text, `toNumber()` throws if unbound); `class Parameter extends ParameterExpression` (`new Parameter(name)`, `.name`; equality by identity+name uuid-free: two `Parameter('t')` are different, as in Qiskit); `class ParameterVector` (`new ParameterVector(name, length)`, `[i]`, `.params`, iterable); type `ParamValue = number | ParameterExpression`.
- `Instruction.params: ParamValue[]`. `QuantumCircuit`: `parameters` (sorted by name, natural order of vector elements), `num_parameters`, `has_parameter(nameOrParam)`, `get_parameter(name)`, `assign_parameters(values: Map|Record|array, inplace=false, strict=true)`; gate methods accept `ParamValue`. Kernels/simulator/statevector throw `QiskitError('… has unbound parameters: t')`.
- Recipe format (JSON): `{ qubits, clbits, calls: [[method, ...args]] }` with args number | list | `{p: "name"}` | `{e: [op, a, b]}` | `{c: recipe}` | `{m: [[[re,im]…]…]}`; `build(recipe)` exists in both languages and returns a circuit. Fixture case: `{name, recipe, bind?: {name: value}, statevector?, counts?, matrix?}`.
- [ ] Write `parameters.test.ts`: `(2*t+1)` prints `1 + 2*t` (string from Qiskit fixture), `sin`, `**`, bind to a number gives a number, partial bind stays an expression, `ParameterVector` names `v[0]`, unbound circuit throws on `Statevector.from_instruction` and on `to_python` stays valid (Task 7), `assign_parameters` strict error for unknown parameter, state vector after `assign_parameters` equals Qiskit's for 12 recipes.
- [ ] Run (RED), implement, run (GREEN). Recipes live in `tools/recipes.py` and are written to `stage2.json` by `tools/make_fixtures.py`.
- [ ] Commit.

### Task 2: Composite gates and circuit algebra
**Files:** Create `packages/qclearn/src/composite.ts`, `packages/qclearn/test/composite.test.ts`. Modify `instruction.ts` (optional `definition`, `matrix`), `kernels.ts` (expand `definition`; apply `matrix`), `circuit.ts`.
**Interfaces:**
- Produces: `class Gate extends Instruction` (`new Gate(name, numQubits, params, definition?)`, `.inverse()`, `.power(n)`, `.control(numCtrl=1, label?, ctrl_state?)`, `.to_matrix()`), `ControlledGate` (`base_gate`, `num_ctrl_qubits`, `ctrl_state`), `UnitaryGate(matrix)`, `PauliGate(label)`, `Initialize(state)`, `StatePreparation(state)`, `MSGate(numQubits, theta)`.
- `QuantumCircuit`: `to_gate(parameter_map?, label?)`, `to_instruction`, `compose(other, qubits?, clbits?, front?, inplace?)`, `tensor(other, inplace?)`, `inverse()`, `power(n)`, `control(n, ctrl_state?)`, `repeat(reps)`, `decompose(gates_to_decompose?, reps=1)`, `mcx(controls, target)`, `mcp(lam, controls, target)`, `mcrx/mcry/mcrz(theta, controls, target)`, `ms(theta, qubits)`, `unitary(matrix, qubits, label?)`, `pauli(label, qubits)`, `initialize(state, qubits?, normalize?)`, `prepare_state(state, qubits?)`. Standard gates' `.inverse()` returns Qiskit's inverse class (`s`↔`sdg`, `rx(-θ)`, `u(-θ,-λ,-φ)`…); `X.control(1)` returns `CXGate`, `X.control(2)` `CCXGate`.
- `prepare_state` applies a unitary taking |0…0⟩ to the state (equals Qiskit's when the qubits start in |0⟩; documented).
- [ ] Tests (fixture-driven, state vectors incl. global phase): custom gate, nested custom gate, `inverse` of a circuit with `s`, `t`, `rx`, `u`, custom gate; `power(3)`, `power(-1)`; `control(2, ctrl_state='01')` of a custom gate and of `rx`; `mcx` with 3, 4, 5 controls; `mcp`; `mcrx/ry/rz`; `ms(θ, 3 qubits)`; random 2- and 3-qubit `unitary`; `pauli('XYZ')`; `initialize` after a `reset`; `compose` with qubit remap and `front=True`; `tensor`; `decompose` one level; `repeat(3)`.
- [ ] Errors: `unitary` non-unitary, `initialize` not normalised without `normalize`, wrong sizes, `control` of a circuit with measure.
- [ ] RED, implement, GREEN, commit.

### Task 3: Circuit information
**Files:** Modify `circuit.ts`; test `packages/qclearn/test/info.test.ts`.
- Produces: `depth(filter?)`, `size(filter?)`, `width()`, `count_ops()` (insertion order like Qiskit's `OrderedDict`), `copy_empty_like()`, `remove_final_measurements(inplace=true)`, `reverse_bits()`, `reverse_ops()`, `num_nonlocal_gates()`, `num_connected_components`, `has_register`, `clear()`, `metadata`. Barriers count 0 toward depth like Qiskit.
- [ ] Fixture-driven tests for 30 random circuits (values computed by Qiskit), error cases, RED, implement, GREEN, commit.

### Task 4: Conditions and loops
**Files:** Create `packages/qclearn/src/controlflow.ts`, `packages/qclearn/src/program.ts`; modify `simulator.ts`, `circuit.ts`, `check.ts`; test `packages/qclearn/test/controlflow.test.ts`.
**Interfaces:**
- Produces: `IfElseOp`, `WhileLoopOp`, `ForLoopOp`, `SwitchCaseOp`, `BreakLoopOp`, `ContinueLoopOp` (Qiskit names, each with `blocks: QuantumCircuit[]`). Methods: `if_test(condition, true_body, qubits?, clbits?)` where `condition = [Clbit | ClassicalRegister, number]` and `true_body: QuantumCircuit | (qc) => void`; `if_else(condition, true_body, false_body, qubits, clbits)`; `else` through a third callback argument of `if_test`; `for_loop(indexset: Iterable<number>, loop_parameter, body, qubits, clbits)`; `while_loop(condition, body, qubits, clbits)`; `switch(target, cases: [values|'default', body][], qubits, clbits)`; `break_loop()`; `continue_loop()`. Callback form: `qc.if_test([c0, 1], q => q.x(0), q => q.z(0))` receives a fresh body circuit sharing the outer bits.
- `compile(circuit): Program` — flat steps: `op`, `collapse`, `jump(to)`, `jumpUnless(condition, to)`; `for_loop` is unrolled with the loop parameter bound; `MAX_LOOP_ROUNDS = 10000`.
- `Simulator.run` uses `Program` for circuits containing control flow; the terminal-measure fast path is used only when there is none. `replay` follows the program with forced outcomes.
- [ ] Tests (counts compared as distributions with Qiskit fixtures, plus exact cases): feedback `if_test` after measure; else branch; `for_loop` with parameter-dependent rotations; `while_loop` that repeats until success (expected rounds via counts); `switch` with default; `break_loop` and `continue_loop` inside `for_loop`; condition on a whole register value; nested if in for; body using a permuted subset of outer bits; zero-round loop; never-true condition; never-ending `while` raises after 10,000 rounds; control flow with a 22-qubit register stays within the memory cap.
- [ ] RED, implement, GREEN, commit.

### Task 5: Operators, Paulis, density matrices
**Files:** Create `operators.ts`, `pauli.ts`, `densitymatrix.ts`; modify `statevector.ts`, `kernels.ts` (export `applyMatrix(re, im, matrix, wires)`), `index.ts`; tests `operators.test.ts`, `pauli.test.ts`, `densitymatrix.test.ts`.
**Interfaces:**
- `Operator(data | circuit | gate)`: `from_circuit`, `data`, `dim`, `num_qubits`, `compose(other, qargs?, front?)`, `dot`, `tensor`, `expand`, `adjoint`, `conjugate`, `transpose`, `power(n)`, `is_unitary()`, `equiv(other)`, `to_matrix()`, `reverse_qargs()`, `apply`-style `Statevector.evolve`. Max 12 qubits (error beyond).
- `Pauli(label | {x,z,phase})`: `to_label`, `to_matrix`, `x`, `z`, `phase`, `num_qubits`, `compose`, `dot`, `tensor`, `expand`, `adjoint`, `commutes`, `anticommutes`, `equiv`, `evolve(circuit)` for Clifford gates only, `to_instruction`.
- `SparsePauliOp`: `from_list`, `from_sparse_list`, `from_operator`, `paulis`, `coeffs`, `simplify`, `add`, `compose`, `dot`, `tensor`, `adjoint`, `mul(scalar)`, `to_matrix`, `sum`, `size`, `num_qubits`, `is_unitary`, `equiv`.
- `Statevector` adds `from_label`, `from_int`, `from_circuit` alias, `evolve(op, qargs?)`, `expectation_value(op, qargs?)`, `inner`, `tensor`, `expand`, `equiv`, `to_dict`, `sample_counts(shots)`, `sample_memory(shots)`, `measure(qargs?)`, `conjugate`, `copy`, `dim`, `dims`, `is_valid`, `purity`, `to_operator`, `trace`, `reverse_qargs`, `seed`, `data`.
- `DensityMatrix`: `from_instruction`, `from_label`, `from_int`, `evolve`, `expectation_value`, `probabilities`, `probabilities_dict`, `purity`, `trace`, `partial_trace`, `to_statevector`, `is_valid`, `tensor`, `expand`, `data`; maximum 12 qubits.
- [ ] Fixture cases from Qiskit for each class (random seeded), plus algebra identities, RED, implement, GREEN, commit.

### Task 6: Sampler and estimator
**Files:** Create `primitives.ts`; test `primitives.test.ts`.
**Interfaces:**
- `StatevectorSampler({default_shots=1024, seed})`, `.run(pubs, {shots})` → job with `.result()`: array-like `PrimitiveResult` of `SamplerPubResult` with `.data[registerName]` a `BitArray` (`get_counts()`, `get_bitstrings()`, `num_bits`, `num_shots`, `shape`, `array`), `.metadata`. A pub is `circuit` or `[circuit, params?, shots?]`.
- `StatevectorEstimator({default_precision=0, seed})`, `.run(pubs, {precision})`; pub `[circuit, observables, params?, precision?]` → `PubResult` with `.data.evs`, `.data.stds` (`NdArray {shape, data, tolist()}`), `.metadata {target_precision, circuit_metadata}`. Observables: Pauli string, `Pauli`, `SparsePauliOp`, dict, or nested arrays of these; parameter values arrays broadcast with numpy rules. `precision > 0` adds seeded Gaussian noise like Qiskit's.
- [ ] Tests: Bell sampling counts vs Qiskit; parametrised circuit with 5 values; observables array broadcast shape; estimator values vs Qiskit for 20 random circuits and `SparsePauliOp`s; errors: circuit with unbound parameters, mismatched shapes, observable of the wrong size, empty pub list.
- [ ] RED, implement, GREEN, commit.

### Task 7: Python and OpenQASM 3 export
**Files:** Modify `export/python.ts`, `export/qasm3.ts`, `export/common.ts`; tests `export2.test.ts`; extend `tools/write_exports.ts` and `tools/check_exports.py`.
- Python: parameters (`Parameter("t")`, `ParameterVector`) with expression source; composite gates as `QuantumCircuit(...).to_gate()` blocks; `.control/.inverse/.power`; `UnitaryGate(np.array(...))`, `qc.initialize/prepare_state`; control flow via `if_else/for_loop/while_loop/switch` with body circuits; `mcx`, `mcp`, `ms`, `pauli`. Output uses numpy only when a matrix is used.
- OpenQASM 3: `input float[64] name;` (names made safe, never equal to a gate or keyword), custom `gate` definitions, `ctrl(n) @`, `negctrl`, `inv @`, `pow(k) @`, native `if/else/for/while/switch/break/continue`; 1-qubit `unitary` as `U(θ,φ,λ)`; multi-qubit `unitary`, `initialize`, `prepare_state` raise `QiskitError` saying to use Python export.
- [ ] `check_exports.py` loads every exported `.py` and `.qasm`, runs both in Qiskit (binding parameters to fixed values), and checks equivalence (state vectors for unitary circuits, counts distributions otherwise). Run `npm run check:exports`: all match.
- [ ] RED (tests for text structure and error cases), implement, GREEN, commit.

### Task 8: Coverage, docs, speed
**Files:** Modify `tools/make_coverage.py`, `packages/qclearn/COVERAGE.md`, `README.md`, `packages/qclearn/bench/run.ts`.
- [ ] Update done lists so everything now present is `done`; items moved by the design to stage 5 are relabelled; `coverage.test.ts` still passes (every QuantumCircuit member listed). Bench still < 2000 ms and a 20-gate parametric loop of 1000 `assign_parameters` calls is under 500 ms.
- [ ] Commit.

### Task 9: Website — document model and Expert controls
**Files:** Modify `apps/web/src/document.ts`, `files.ts`, `execute.ts`, `help.ts`, `App.tsx`, `components/{Palette,Canvas,Inspector,Results,CodePanel}.tsx`, `styles.css`; add `components/Expectation.tsx`, `components/Gates.tsx`; tests alongside.
- Document: a placement's angle may be a number or a text expression (`theta`, `2*theta + 0.5`; a small safe expression parser, no `eval`); `Doc.angles: Record<string, number>` holds slider values; `Placement.condition?: {clbitFrom: id | wire, value}`; `Doc.gates: {name, items, qubits}[]` for custom gates; `Doc.observables: string[]`. Version 2 files; `parse` accepts 1 and 2 and rejects anything else.
- Inspector: an angle box accepts a name → "Add slider"; the slider drives `Doc.angles` and results update; named values appear in the exported code as `Parameter`s bound at the end.
- "Make a gate": select a rectangle of columns on some wires (shift-drag or multi-select), name it; it joins the palette and places as one tile, expandable to see inside.
- Condition: Inspector offers "Only if bit N reads 0/1" on a gate placed after a measure.
- Expectation: enter Pauli strings; results panel lists values from exact state for up to 10 qubits.
- Tests: document logic unit tests; component tests; Playwright flow: add a slider, move it, probabilities change; make a gate and use it twice; conditional gate gives the feedback result; Pauli value of Bell pair `ZZ` is `1`.
- [ ] RED, implement, GREEN, commit.

### Task 10: Whole-branch review
- [ ] Run `npm test`, `npm run typecheck`, `npm run check:exports`, `npm run bench -w qclearn`, `npm run e2e -w qclearn-web`.
- [ ] One fresh review of the branch on the most capable model with the Review Focus above; fix Critical and Important findings test-first, ledger minors, then finish the branch.
