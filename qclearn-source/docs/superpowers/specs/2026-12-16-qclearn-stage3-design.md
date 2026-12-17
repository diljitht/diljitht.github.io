# QCLearn stage 3: noise

Approved in conversation on 2026-12-16 ("yes proceed with stage-3"), following the earlier scope: noise channels, Aer-like noise models, density-matrix simulation, readout error, and a simple "Add noise" switch on the website.

## Intent
Let people see what real, imperfect hardware does to a circuit, in the browser, with results that agree with Qiskit and Qiskit Aer, and export the same noisy experiment as a Python file for Aer. Simple by default (one switch), powerful when needed (named error kinds, per-gate errors in the library).

## Goals
Library (`packages/qclearn`, names as in Qiskit / `qiskit_aer.noise`):
- **Channels** (`quantum_info`): `Kraus`, `SuperOp`, `Choi`, `PTM` with conversions between them, `compose`, `dot`, `tensor`, `expand`, `adjoint`, `conjugate`, `transpose`, `is_cptp`, `is_unitary`, `to_operator`, `to_instruction` (Kraus and SuperOp append to a circuit); `DensityMatrix.evolve(channel)` and circuits containing channels.
- **Errors** (`qiskit_aer.noise`): `QuantumError`, `pauli_error`, `depolarizing_error`, `mixed_unitary_error`, `coherent_unitary_error`, `kraus_error`, `amplitude_damping_error`, `phase_damping_error`, `phase_amplitude_damping_error`, `thermal_relaxation_error`, `reset_error`; `QuantumError.compose/tensor/expand/ideal/to_quantumchannel/probabilities/circuits`; `ReadoutError(probabilities)` with `compose/tensor/expand`.
- **`NoiseModel`**: `add_all_qubit_quantum_error`, `add_quantum_error` (specific qubits), `add_all_qubit_readout_error`, `add_readout_error`, `noise_instructions`, `noise_qubits`, `basis_gates`, `is_ideal()`, `to_dict()`-like summary. Errors attach to instructions by name (`'cx'`, `'x'`, `'measure'`, `'reset'`, custom gate names). Errors on `measure` act just before the measurement; on `reset` just after it.
- **Noisy simulation**: `Simulator.run(circuit, {shots, seed_simulator, noise_model})` returns counts. Mid-circuit measures, resets and conditions keep working. `noisy_density_matrix(circuit, noise_model)` returns the exact final `DensityMatrix` (circuits without measures, resets or conditions that depend on results) so the website can show exact probabilities beside sampled counts.
- **Exports**: `to_python(circuit, {noise_model})` writes a program using `qiskit_aer.noise` that builds the same model and runs it on `AerSimulator`. OpenQASM has no noise, so `qasm3.dumps` is unchanged.
- **Verification against Qiskit/Aer** (`qiskit-aer` 0.18.4 in `.venv`): every error's superoperator equals Aer's `to_quantumchannel()` within 1e-10; noisy counts equal Aer's as distributions (5σ); the exact noisy density matrix equals Aer's `density_matrix` method within 1e-9; the Python export runs in Aer and agrees.

Website (`apps/web`):
- An **"Add noise"** panel with one switch. On: two sliders, "Gate errors" (0 to 10 %, applied as depolarizing error after every gate) and "Measurement errors" (0 to 20 %, readout flip probability), and one choice "Kind of gate error" (depolarizing, bit flip, phase flip, amplitude damping, "decay over time" = thermal relaxation with T1/T2 fields). Off by default; the panel is collapsed text until the switch is on.
- Run shows noisy counts; the exact noisy probabilities bar (from the density matrix) is shown beside them when possible; a line shows purity ("How mixed: 0.93").
- The state probe panel, when noise is on, says the state is mixed, shows probabilities and purity, and hides the Dirac and Q-sphere views (a mixed state has neither).
- Saved files move to version 3 (versions 1 and 2 still open). Python export includes the noise model; the OpenQASM tab says noise is not part of OpenQASM.

## Non-goals
Devices, coupling maps, backend-derived noise and transpiling (stage 4); OpenQASM import, circuit library (stage 5); stabilizer / MPS methods; noise on custom gates' inner gates; Aer's `save_*` instructions; `NoiseModel.from_backend`.

## Anti-goals
A noise UI that makes the default page busier; a run that is much slower with noise off (the noiseless path must stay as fast as now); noise results that look plausible but differ from Aer.

## Constraints
- Up to 8 qubits, as everywhere. Noisy trajectories: at most 100,000 shots × circuit cost; the benchmark must show 1,024 shots of an 8-qubit, 200-gate noisy circuit in under 2 s.
- Exact seeds: with `seed_simulator` results are repeatable in QCLearn (not equal to Aer's samples; compared as distributions).
- No runtime dependencies. Anything written to exports comes only from validated numbers and names.
- A probability or matrix that is not a valid channel (negative probabilities, probabilities not summing to 1, Kraus operators not trace preserving) raises `QiskitError` at construction, like Aer.

## Approaches considered
1. **Density-matrix simulation for every noisy run**: exact, but cannot follow mid-circuit measurement results or conditions without branching, and costs 4^n memory.
2. **Quantum trajectories** (per shot: choose each error branch with its probability, keep a statevector): handles measures, resets and conditions naturally, memory 2^n, and its counts converge to the same distribution as Aer. Slower per shot.
3. **Chosen: trajectories for `run`, exact density matrix for `noisy_density_matrix`.** Trajectory cost is acceptable at 8 qubits; the exact path gives the website clean probabilities and purity.
Error storage: like Aer, a `QuantumError` is a list of (circuit-of-instructions, probability); Kraus errors are stored as a single Kraus instruction. This makes composition, export and trajectories uniform.

## Left to the builder
Numerical details (tolerances 1e-10 for matrices, 1e-9 sums); the layout of the noise panel within the existing sidebar; which error kinds beyond the five listed appear in the website's list.
