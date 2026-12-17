# The QCLearn library

The `qclearn` package is the simulator behind QCLearn. It is a small TypeScript library with no runtime dependencies. Its names and its results follow Qiskit's, so a circuit written here reads like Qiskit code. It is not on npm yet: import it from `packages/qclearn/src` (the website imports it as `qclearn`).

Every code block on this page is run by the test suite (`docs.test.ts`). A comment of the form `// → value` after a `console.log` is the exact text that line prints, and the test fails if it does not.

- [Circuits](#circuits)
- [Running a circuit](#running-a-circuit)
- [State vectors](#state-vectors)
- [Bit order](#bit-order)
- [Measurement, reset and barriers](#measurement-reset-and-barriers)
- [Angles and global phase](#angles-and-global-phase)
- [Errors and limits](#errors-and-limits)
- [Differences from Qiskit](#differences-from-qiskit)

All the gates are listed in [qclearn-gates.md](qclearn-gates.md).

## Circuits

`new QuantumCircuit(qubits, clbits)` makes a circuit of `qubits` quantum wires and `clbits` classical bits (0 if you leave it out). Every gate method returns the circuit, so calls chain.

```js
import { QuantumCircuit } from 'qclearn'

const qc = new QuantumCircuit(2)
qc.h(0).cx(0, 1)
console.log(qc.num_qubits) // → 2
console.log(qc.size()) // → 2
console.log(qc.depth()) // → 2
console.log(JSON.stringify(qc.count_ops())) // → {"h":1,"cx":1}
```

- `size()` counts instructions (barriers do not count). `depth()` is the length of the longest chain of instructions that share a wire. `width()` is qubits plus classical bits. `count_ops()` gives how many times each instruction occurs, most frequent first. `num_nonlocal_gates()` counts gates on two or more qubits.
- `copy()` makes an independent copy. `append(gate, qubits)` adds a gate object you built yourself.
- A wire can be given as a number (`0` is the first qubit) or as a `Qubit` object from the circuit.

Two gates on different wires have depth 1 together:

```js
import { QuantumCircuit } from 'qclearn'

const qc = new QuantumCircuit(2)
qc.h(0).h(1)
console.log(qc.depth()) // → 1
```

## Running a circuit

`new Simulator().run(circuit, { shots })` samples the circuit and `.result().get_counts()` gives the counts as an object from bit string to number of times seen. `shots` defaults to 1024 and must be a whole number from 1 to 100,000.

```js
import { QuantumCircuit, Simulator } from 'qclearn'

const qc = new QuantumCircuit(2, 2)
qc.h(0).cx(0, 1).measure(0, 0).measure(1, 1)
const counts = new Simulator().run(qc, { shots: 1000 }).result().get_counts()
console.log(Object.keys(counts).sort().join(' ')) // → 00 11
console.log(counts['00'] + counts['11']) // → 1000
```

The two qubits are entangled, so only `00` and `11` ever appear, and each turns up about half the time. The split between them is random and differs from run to run. A circuit with no measure has no counts: `get_counts()` throws (see [errors](#errors-and-limits)).

A circuit that is certain gives the same answer every time:

```js
import { QuantumCircuit, Simulator } from 'qclearn'

const qc = new QuantumCircuit(1, 1)
qc.x(0).measure(0, 0)
console.log(JSON.stringify(new Simulator().run(qc, { shots: 500 }).result().get_counts())) // → {"1":500}
```

### Repeating a run

`seed_simulator` fixes the random numbers, so the same circuit with the same seed and shots gives the same counts every time.

```js
import { QuantumCircuit, Simulator } from 'qclearn'

const qc = new QuantumCircuit(1, 1)
qc.h(0).measure(0, 0)
const run = () => JSON.stringify(new Simulator().run(qc, { shots: 200, seed_simulator: 7 }).result().get_counts())
console.log(run() === run()) // → true
```

The seed is a whole number of 0 or more. The same seed gives the same counts with this library; it does not give the same draws as Qiskit (see [differences](#differences-from-qiskit)).

### `measure_all`

`qc.measure_all()` adds a barrier, a new classical register as wide as the circuit, and a measure on every qubit.

```js
import { QuantumCircuit, Simulator } from 'qclearn'

const qc = new QuantumCircuit(3)
qc.h(0).cx(0, 1).cx(1, 2).measure_all()
console.log(qc.num_clbits) // → 3
const counts = new Simulator().run(qc, { shots: 400 }).result().get_counts()
console.log(Object.keys(counts).sort().join(' ')) // → 000 111
```

## State vectors

`Statevector.from_instruction(circuit)` gives the exact state a circuit makes from all zeros, with no sampling. The circuit must not contain a measure or reset.

```js
import { QuantumCircuit, Statevector } from 'qclearn'

const qc = new QuantumCircuit(2)
qc.h(0).cx(0, 1)
const state = Statevector.from_instruction(qc)
console.log(JSON.stringify(state.probabilities_dict(null, 4))) // → {"11":0.5,"00":0.5}
console.log(state.data.map(z => z.re.toFixed(4)).join(' ')) // → 0.7071 0.0000 0.0000 0.7071
console.log(state.dim) // → 4
```

JavaScript lists object keys that look like whole numbers (such as `11`) before those that do not (such as `00`), so the order of keys in a printed object is not the bit order; sort the keys when the order matters. `probabilities()` is an array indexed by the number the bit string spells; `probabilities_dict()` leaves out the zero ones and uses bit strings as keys. Both take `(qargs, decimals)`: `qargs` is a list of qubits to keep (the others are summed over) and `decimals` rounds. `data` is the list of amplitudes, each `{ re, im }`. `to_dict(decimals)` is the same with bit strings as keys, leaving out zero amplitudes.

Only some of the qubits:

```js
import { QuantumCircuit, Statevector } from 'qclearn'

const qc = new QuantumCircuit(2)
qc.x(1)
const state = Statevector.from_instruction(qc)
console.log(JSON.stringify(state.probabilities_dict([0], 4))) // → {"0":1}
console.log(JSON.stringify(state.probabilities_dict([1], 4))) // → {"1":1}
```

### Building and combining states

- `Statevector.from_label('01+-rl')` builds a product state from characters: `0`, `1`, `+` (|0⟩+|1⟩ over √2), `-` (|0⟩−|1⟩ over √2), `r` (|0⟩+i|1⟩ over √2) and `l` (|0⟩−i|1⟩ over √2). The leftmost character is the highest qubit.
- `Statevector.from_int(value, dims)` is the basis state `value` in `dims` dimensions (`dims` is a power of 2).
- `new Statevector([amplitudes])` takes numbers or `{ re, im }` objects; there must be 2ⁿ of them.
- `a.tensor(b)` is a ⊗ b with `b` on the low qubits; `a.expand(b)` is b ⊗ a.
- `state.evolve(circuitOrGate, qargs)` applies a circuit or gate to some qubits and returns the new state.
- `a.inner(b)` is ⟨a|b⟩; `a.equiv(b)` is true when the states are equal up to a global phase.
- `reverse_qargs()` swaps the order of the qubits. `conjugate()`, `copy()`, `trace()`, `purity()` and `is_valid()` are as in Qiskit.

```js
import { QuantumCircuit, Statevector } from 'qclearn'

const plus = Statevector.from_label('+')
const minus = Statevector.from_label('-')
console.log(plus.inner(minus).re.toFixed(4)) // → 0.0000
const flip = new QuantumCircuit(1)
flip.h(0).z(0).h(0)
console.log(Statevector.from_label('0').evolve(flip).equiv(Statevector.from_label('1'))) // → true
```

(`+` and `-` are orthogonal, and H·Z·H is X, so it turns |0⟩ into |1⟩.)

### Sampling a state vector

`sample_counts(shots, qargs)` samples a state without building a circuit, and `sample_memory(shots, qargs)` returns the outcomes one by one. `measure(qargs)` measures once and returns the outcome with the collapsed state; `reset(qargs)` measures and flips back to 0. `seed(n)` fixes the random numbers.

```js
import { QuantumCircuit, Statevector } from 'qclearn'

const qc = new QuantumCircuit(2)
qc.h(0).cx(0, 1)
const state = Statevector.from_instruction(qc)
const [outcome, after] = state.measure()
console.log(outcome === '00' || outcome === '11') // → true
console.log(JSON.stringify(after.probabilities_dict(null, 4)) === JSON.stringify({ [outcome]: 1 })) // → true
```

After one qubit of a Bell pair is measured, the state is `|00⟩` or `|11⟩` with certainty, whichever was read.

## Bit order

Bit strings are written with the highest-numbered qubit on the left, so **the rightmost bit is qubit 0**. This is Qiskit's convention and it applies to counts, probabilities and `data` indexes.

```js
import { QuantumCircuit, Statevector } from 'qclearn'

const qc = new QuantumCircuit(3)
qc.x(0)
console.log(JSON.stringify(Statevector.from_instruction(qc).probabilities_dict())) // → {"001":1}
const other = new QuantumCircuit(3)
other.x(2)
console.log(JSON.stringify(Statevector.from_instruction(other).probabilities_dict())) // → {"100":1}
```

Classical bits follow the same rule: `measure(q, c)` writes qubit `q` into classical bit `c`, and in the counts classical bit 0 is the rightmost character.

```js
import { QuantumCircuit, Simulator } from 'qclearn'

const qc = new QuantumCircuit(2, 2)
qc.x(0).measure(0, 1).measure(1, 0)
console.log(JSON.stringify(new Simulator().run(qc, { shots: 10 }).result().get_counts())) // → {"10":10}
```

Qubit 0 is 1 and was written into classical bit 1, so the string is `10`.

## Measurement, reset and barriers

- `measure(qubit, clbit)` reads a qubit into a classical bit and collapses the qubit. You can keep using the qubit afterwards.
- `reset(qubit)` sets a qubit back to 0 (by measuring it and flipping it when it reads 1).
- `barrier(...qubits)` is a divider that does not change the state; with no arguments it covers every qubit.
- Measuring in the middle of a circuit is allowed. Each distinct sequence of results is followed separately, so a circuit that measures in the middle many times can be slow.

```js
import { QuantumCircuit, Simulator } from 'qclearn'

const qc = new QuantumCircuit(1, 1)
qc.x(0).reset(0).measure(0, 0)
console.log(JSON.stringify(new Simulator().run(qc, { shots: 100 }).result().get_counts())) // → {"0":100}
```

A measured qubit is no longer in superposition, so measuring twice gives the same answer twice:

```js
import { QuantumCircuit, Simulator } from 'qclearn'

const qc = new QuantumCircuit(1, 2)
qc.h(0).measure(0, 0).measure(0, 1)
const counts = new Simulator().run(qc, { shots: 300 }).result().get_counts()
console.log(Object.keys(counts).sort().join(' ')) // → 00 11
```

## Angles and global phase

Angles are in radians. `qc.rx(Math.PI / 2, 0)` is a quarter turn about the X axis; the editor asks for the same angle as a multiple of π (0.5). A circuit can also carry a global phase, `qc.global_phase`, which is kept between 0 and 2π and has no effect on probabilities.

```js
import { QuantumCircuit, Statevector } from 'qclearn'

const qc = new QuantumCircuit(1)
qc.rx(Math.PI / 2, 0)
const [zero, one] = Statevector.from_instruction(qc).data
console.log(zero.re.toFixed(4), zero.im.toFixed(4)) // → 0.7071 0.0000
console.log(one.re.toFixed(4), one.im.toFixed(4)) // → 0.0000 -0.7071
```

That is (|0⟩ − i|1⟩)/√2, as in the [gate reference](gates.md).

```js
import { QuantumCircuit } from 'qclearn'

const qc = new QuantumCircuit(1, { global_phase: 3 * Math.PI })
console.log((qc.global_phase / Math.PI).toFixed(4)) // → 1.0000
```

## Errors and limits

Mistakes raise a `QiskitError` with a plain message. The library never returns a wrong answer for an input it does not accept.

```js
import { QuantumCircuit, Simulator } from 'qclearn'

const attempt = run => {
  try {
    run()
  } catch (error) {
    console.log(error.name + ': ' + error.message)
  }
}
attempt(() => new Simulator().run(new QuantumCircuit(9, 9).measure(0, 0)))
// → QiskitError: simulation is limited to 8 qubits; this circuit has 9
attempt(() => new Simulator().run(new QuantumCircuit(1, 1).measure(0, 0), { shots: 0 }))
// → QiskitError: shots must be a whole number from 1 to 100000
attempt(() => new Simulator().run(new QuantumCircuit(1)).result().get_counts())
// → QiskitError: no counts: the circuit has no measure
attempt(() => new QuantumCircuit(1).cx(0, 0))
// → QiskitError: cx was given the same qubit twice
```

| Limit | Value |
| --- | --- |
| Qubits in a simulation | 8 |
| Shots per run | 1 to 100,000 |
| Gates in a circuit in the editor | 1,000 |
| Memory for mid-circuit measurement branches | `max_memory_mb` run option, default 512 |

## Differences from Qiskit

- Counts follow Qiskit's probability distribution but not its individual random draws, so a seed gives different (equally valid) counts than the same seed in Qiskit.
- Only the state vector simulator exists: no noise, no transpiler, no other backends, no other quantum-information objects than `Statevector`.
- Gate matrices, the bit order and the names match Qiskit's; the test suite compares them with results saved from real Qiskit.

Not affiliated with or endorsed by IBM.
