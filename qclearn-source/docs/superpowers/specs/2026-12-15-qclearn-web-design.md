# QCLearn: website and JavaScript library (draft for approval, 2026-12-15)

## Intent
A hosted website where people build quantum circuits by drag and drop, run them and
export them as Python, easy for newcomers and quick for experts. Underneath it, a new
JavaScript library, written from scratch, that is compatible with Qiskit, including
noise models and specific hardware. The library is usable without the website.

## Goals
- Simulation runs in the visitor's browser; the site is static files.
- Qiskit users recognise the code: same class, method and argument names, same argument
  order, same qubit and bit ordering, same result formats.
- Results agree with Qiskit, proven by automated comparison.
- The page stays responsive during heavy work.
- All Qiskit features are the target, delivered in stages (below).

## Anti-goals
- A feature that exists in name but silently gives a different answer from Qiskit. An
  unsupported call raises an error that names it.
- A user has to write code to use the website.

## What "compatible" means
| Area | Promise |
|---|---|
| State vectors, operators, probabilities, expectation values | Equal to Qiskit within 1e-10, including global phase |
| Measurement counts | Same distribution. Random draws differ, also with the same seed |
| Compiling for a device | Result is equivalent to the input and obeys the device's gates and connections. It need not be gate-for-gate what Qiskit produces |
| Errors | Invalid input raises, as in Qiskit; message wording may differ |

A coverage list, generated from the installed Qiskit's public API, marks every item as
done, planned (with its stage) or not possible in a browser. That list is how "fully
compatible" is measured. It is published with the library.

Not possible in a browser: running arbitrary Python files. Not wanted: running on real
IBM hardware (the owner dropped it); device support is simulation and compiling only.
Memory limits circuit size: a state vector takes 16 MB at 20 qubits and 1 GB at 26; a
density matrix (exact noise) takes 256 MB at 12 and 1 GB at 13.

Full parity with a library of Qiskit's size is a long, continuing effort, and Qiskit
keeps changing. Parity is checked against one pinned version (2.6.x) at a time.

## Stages
Each stage is usable on its own and gets its own design detail and plan.

| Stage | Library | Website gains |
|---|---|---|
| 1 | Circuits, registers, all standard gates, state vector simulation, counts, OpenQASM and Python export | Drag-and-drop editor, run, results, export, save/open, examples |
| 2 | Parameters, custom and composite gates, conditions and loops, operators and Paulis, sampler and estimator | Expert controls |
| 3 | Noise channels, noise models like Aer's, density matrix and sampled noisy runs, readout error | "Add noise" panel |
| 4 | Device descriptions and snapshots, compiling: translation, layout, routing, optimisation | "Run like device X", compiled view |
| 5 | OpenQASM import, circuit library and synthesis, other simulation methods (stabilizer, matrix product state) | Import, larger circuits |

## Approaches
1. **Own library in TypeScript (chosen).** Small, fast to load, fully ours. Every
   feature must be written and checked.
2. **Qiskit compiled to run in the browser.** More features sooner, but a large download
   and a slow start. Rejected by the owner.
3. **Qiskit on a server.** Complete, but costs money per visitor. Rejected earlier.

## Stage 1 design

### Shape
- `packages/qclearn` (library) and `apps/web` (React site), one repository.
- TypeScript, ES modules, no runtime dependencies in the library; runs in current
  Chrome, Edge, Firefox, Safari and in Node.

```js
const qc = new QuantumCircuit(2, 2)
qc.h(0)
qc.cx(0, 1)
qc.measure([0, 1], [0, 1])
const job = new Simulator().run(qc, { shots: 1024, seed_simulator: 7 })
job.result().get_counts()                  // { '00': 510, '11': 514 }
Statevector.from_instruction(unmeasured)   // a circuit without measures; same amplitudes as Qiskit
```

`run` is synchronous in the library; the website calls it inside a Web Worker.

### Parts
| Part | Does | Depends on |
|---|---|---|
| `circuit` | Registers, instructions, validation | gates |
| `gates` | Each standard gate's parameters, matrix, inverse and definition | complex |
| `complex`, `linalg` | Numbers and matrices on typed arrays | nothing |
| `sim` | Applies gates to the state in place, samples counts | circuit, gates |
| `export` | OpenQASM and Qiskit Python text | circuit |

- State: two `Float64Array`s (real, imaginary). Special fast paths for diagonal,
  permutation and controlled gates.
- WebAssembly or WebGPU is added only if a measured benchmark calls for it. Target:
  20 qubits and 200 gates in under 2 seconds on a typical laptop.
- Measure in the middle of a circuit and `reset` work, by simulating shot by shot when
  the fast path does not apply.
- Stage 1 limit: 24 qubits, with a clear error above it.

### Proof of compatibility
A development-only Python script runs real Qiskit and writes reference results: every
standard gate with several parameters and wire orders, and a few hundred seeded random
circuits. The JavaScript tests compare amplitudes to 1e-10 and counts statistically.
Exported Python and OpenQASM are loaded back into Qiskit and compared.

### Website
Palette, wires, canvas, gate help, live Python code, results charts, undo/redo,
save/open, examples. The circuit the page edits is a `QuantumCircuit`; there is no
second circuit model. Saved files are its instructions as JSON, plus gate positions.

## Constraints
- Qiskit is Apache-2.0: code adapted from it keeps its notices. "Qiskit" is IBM's mark,
  so the site says it is compatible with Qiskit and not affiliated.

## Left to the builder
File layout inside each part, visual styling, chart drawing, and hosting provider.
