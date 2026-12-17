# QCLearn stage 2: design (draft for approval, 2026-12-15)

Adds to `2026-12-15-qclearn-web-design.md`; its goals, anti-goals and compatibility table still apply.

## Library

| Part | Adds | Notes |
|---|---|---|
| Parameters | `Parameter`, `ParameterVector`, expressions, `assign_parameters`, `parameters` | JavaScript has no operator overloading: Qiskit's `2*p + 1` is written `p.mul(2).add(1)` |
| Custom gates | `to_gate`, `to_instruction`, `compose`, `tensor`, `inverse`, `power`, `control`, `repeat`, `decompose` | |
| More gates | `mcx`, `mcp`, `mcrx`, `mcry`, `mcrz`, `ms`, `pauli`, `unitary`, `initialize`, `prepare_state` | Matrices are arrays of `{re, im}` |
| Circuit information | `depth`, `size`, `width`, `count_ops`, `copy_empty_like`, `remove_final_measurements`, `reverse_bits` | |
| Conditions and loops | `if_test` with else, `for_loop`, `while_loop`, `switch`, `break_loop`, `continue_loop` | Python's `with` blocks become functions: `qc.if_test([bit, 1], q => q.x(0), q => q.z(0))`. A `while_loop` stops with an error after 10,000 rounds |
| Operators | `Operator`, `Pauli`, `SparsePauliOp`, `DensityMatrix`, the main `Statevector` methods | `DensityMatrix` is also what stage 3 builds noise on |
| Primitives | `StatevectorSampler`, `StatevectorEstimator` | Same input and result shapes as Qiskit |

Export to Python and OpenQASM 3 covers all of the above where the format can express it;
where it cannot, export raises and says why.

**Moved to stage 5** (listed as stage 2 today, rarely needed, still targets): Clifford and
stabilizer classes, random states and operators, entanglement and distance measures,
timing, stretches, boxes and run-time classical variables, and the other Pauli list classes.

## Website

| Feature | What the user does |
|---|---|
| Named angles | Types a name such as `theta` in an angle box and gets a slider; probabilities follow the slider for up to 10 qubits |
| Custom gates | Selects several gates, chooses "Make a gate", and reuses it from the palette |
| Conditions | Marks a gate "only if bit 1 reads 1", after a measure |
| Expectation value | Types a Pauli string such as `ZZ` and sees its value |

Loops are available in the library only. Saved files move to version 2; version 1 files
still open.

## Approaches to the website part
1. **The four features above (recommended).** Covers what stage 2 adds that can be shown
   visually without the page becoming a programming tool.
2. **Everything, including loops on the canvas.** Loops need nested boxes and a second
   level of editing, which is much more work and harder for newcomers.
3. **Library only, website later.** Quickest, but nothing new to see or try.

## Order of work
Parameters, custom gates, conditions and loops, operators and primitives, then the
website. Each is tested against real Qiskit before the next starts.

## Left to the builder
Internal file layout, expression representation, visual styling, and the rule for how
`mcx` and friends are decomposed on export.
