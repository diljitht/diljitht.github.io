# QCLearn becomes a beginner's course: remove the advanced features (part 1 of 2)

## Intent
QCLearn now teaches beginners how a quantum computer works and how to build circuits, with lessons that
include the maths. The owner decided advanced options are not needed, and asked for them to be removed
from the website **and** the library. Stage 4 (devices, transpiling) is cancelled. This is part 1: the
removal. Part 2 (a separate design) adds the lessons and documentation.

## Goals
- A website with only what a beginner needs: place gates, run, see counts and probabilities, see the
  state (Dirac notation and Q-sphere) at any point on the wires, open and save circuits, examples.
- A smaller library: circuits, standard gates, state-vector and shot simulation, measurement, reset.
- Every remaining feature keeps its tests, and Qiskit comparisons for what stays still pass.

## Non-goals / anti-goals
- No new features, no lessons (part 2).
- Do not weaken the kept features: no loss of the 8-qubit limit, the panel layout, undo/redo, drag and drop.
- Do not leave dead code, unused tests, fixtures or scripts behind for removed features.

## Constraints
- Work on a branch; the removed code stays recoverable from git history (stage 1–3 commits on `main`).
- Library has no runtime dependencies; `npm test`, typecheck, e2e, `check:exports` (renamed if it no
  longer checks exports) stay green at the end.

## Approaches
1. Delete the features and everything that only served them, test-first where behaviour changes. (chosen: the owner asked for removal, not hiding)
2. Hide behind an "Advanced" switch. Rejected by the owner.
3. Website only. Rejected by the owner ("website and library, remove it all").

## What is removed (my boundary calls; the builder rules on dependencies)
Library: parameters and expressions, custom/composite gates, control flow and conditions, operators and
Paulis, primitives (Estimator/Sampler), channels, noise models and noisy simulation, density matrix,
collapse, Python and OpenQASM export. Kept: complex numbers, errors, instructions, standard gates,
circuit, kernels, statevector, simulator (statevector, shots, measure, reset), random sampling.
Gates with numeric angles (`rx`, `ry`, `rz`) stay as plain numbers.
Website: Tools tabs Noise, Angles, Custom, Expect, Code; Export; named angles; custom gates; "Only if bit"
conditions; the "More gates" list (the palette keeps h x y z s t rx ry rz cx cz swap ccx, measure,
reset, barrier); noise in the run, in the file format and in State (mixedness); examples that use them.
The Tools panel becomes a plain "Gate" panel (no tabs) so part 2 can reuse the space for lessons.
Files: the format keeps `qclearn` version 3's basic fields; older and newer files that contain removed
features are refused with the existing "isn't a valid QCLearn circuit" message.
Tools and tests: Python scripts, fixtures, test files and e2e steps that only covered removed features;
README and docs are updated to match.

## Left to the builder
Exact dependency order of deletions (e.g. what `circuit.ts` imports from removed files), which gates
must stay because the Q-sphere or examples need them, and how to trim `check_exports.py`.
