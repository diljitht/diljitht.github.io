# QCLearn Stage 3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (Native).

**Goal:** Channels, Aer-style errors and noise models, noisy simulation (trajectories + exact density matrix), readout error, Python export of noise, and a simple website "Add noise" panel.
**Architecture:** `channels.ts` (Kraus/SuperOp/Choi/PTM) → `noise.ts` (QuantumError, ReadoutError, NoiseModel) → noisy paths in `simulator.ts` and `densitymatrix.ts`. Fixture tools build the same model in Python (Aer) and TypeScript from one JSON recipe.
**Spec:** `docs/superpowers/specs/2026-12-16-qclearn-stage3-design.md`

## Global Constraints
- Qiskit 2.6.x / qiskit-aer 0.18.x names and argument order; unsupported calls raise `QiskitError` naming the call.
- Superoperators and density matrices equal Aer within 1e-10 (1e-9 for simulated density matrices); counts compared as distributions only (5σ).
- Up to 8 qubits. No runtime dependencies. Noiseless runs keep their speed.
- Anything in exports comes only from validated numbers and names.

## Review Focus
- A noise model with no applicable errors, or an error with probability 0 or 1, behaves like no noise / certain error.
- Invalid probabilities and non-trace-preserving Kraus sets are refused at construction.
- Errors on `measure` act before the measurement; on `reset` after; both inside conditions and loops.
- Qubit order of errors on specific qubits (`add_quantum_error(e, 'cx', [1, 0])`) is little-endian and not mirrored.
- Readout error matrices apply to the right classical bits for circuits with several registers.
- The website: noise off must produce exactly the old results; slider extremes (0 %, 10 %, 20 %) never produce NaN or negative probabilities.

### Task 1: Channels
`channels.ts`: `Kraus(data | Operator | Instruction)`, `SuperOp`, `Choi`, `PTM` (Qiskit column-stacking conventions), conversions both ways via a complex Hermitian eigen-solver for Choi→Kraus, `compose/dot/tensor/expand/adjoint/conjugate/transpose/is_cptp/is_unitary/to_operator/to_instruction`; `DensityMatrix.evolve(channel)`; channel instructions in circuits evolve a DensityMatrix. Fixtures from Qiskit (`tools/make_channels.py` → `channels.json`): conversions and compositions of random channels. Test: each conversion equals Qiskit within 1e-10; non-CPTP Kraus rejected by `is_cptp`.
### Task 2: Errors and noise model
`noise.ts`: all constructors in the spec; `QuantumError` stores `(instructions, probability)` list; `to_quantumchannel()` returns `SuperOp`; `compose/tensor/expand`; `ReadoutError`; `NoiseModel`. Fixtures (`tools/make_noise.py` → `noise.json`) from Aer: superoperator of every error kind with several parameters, composed and tensored errors, readout matrices. Tests for validation errors and `NoiseModel` bookkeeping (`noise_instructions`, `noise_qubits`, `basis_gates`, `is_ideal`).
### Task 3: Noisy simulation
`Simulator.run` with `noise_model`: trajectories (compile program once; per shot pick error branches; share noiseless prefix is not required); readout error after measure sampling; reset/measure errors; `noisy_density_matrix(circuit, noise_model)`. Fixtures: Aer counts distributions (5σ) and exact `density_matrix` results for a list of circuits × models. Tests: zero-probability error equals noiseless; probability-1 bit flip flips; error on measure acts before; conditions after a noisy measure follow the flipped bit.
### Task 4: Python export of noise
`to_python(circuit, {noise_model, ...})`; `tools/check_exports.py` runs noisy exports in Aer and compares counts. Hostile names rejected as before.
### Task 5: Website noise
Doc v3 `noise` field and file version 3; `noise.ts` builds a `NoiseModel` from the panel's settings; `execute.ts` uses it and returns exact noisy probabilities + purity; `components/NoisePanel.tsx`; state panel and export text adapt; tests (component, file round-trip, extremes) and a Playwright flow.
### Task 6: Coverage, README, benchmark
Coverage list, README, benchmark (noisy 8 qubits × 200 gates × 1,024 shots < 2 s).
### Task 7: Whole-branch review, fixes, finish
