"""Writes reference results from real Qiskit for the JavaScript tests."""
import json
import math
import random
from pathlib import Path

from qiskit import QuantumCircuit, transpile
from qiskit.providers.basic_provider import BasicSimulator
from qiskit.circuit.library.standard_gates import get_standard_gate_name_mapping
from qiskit.quantum_info import Operator, Statevector

OUT = Path(__file__).resolve().parent.parent / "packages" / "qclearn" / "test" / "fixtures"
NOT_UNITARY = {"measure", "reset", "delay"}


def pairs(values):
    return [[float(v.real), float(v.imag)] for v in values]


def write(name, data):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8", newline="\n")


def angle_sets(count):
    rng = random.Random(1234)
    if count == 0:
        return [[]]
    special = [0.0, -math.pi, math.pi / 2, 2 * math.pi]
    return [[rng.uniform(-7, 7) for _ in range(count)],
            [rng.uniform(-7, 7) for _ in range(count)],
            [special[i % len(special)] for i in range(count)]]


def gates():
    result = []
    for name, gate in sorted(get_standard_gate_name_mapping().items()):
        entry = {"name": name, "className": gate.base_class.__name__, "numQubits": gate.num_qubits,
                 "numParams": len(gate.params), "cases": []}
        if name not in NOT_UNITARY:
            for params in angle_sets(len(gate.params)):
                built = gate.base_class(*params) if params else gate.base_class()
                matrix = Operator(built).data
                entry["cases"].append({"params": params, "matrix": [pairs(row) for row in matrix]})
        result.append(entry)
    return result


def random_circuits(count=300):
    rng = random.Random(99)
    table = get_standard_gate_name_mapping()
    unitary = sorted(n for n in table if n not in NOT_UNITARY)
    result = []
    for index in range(count):
        n = rng.randint(1, 6)
        qc = QuantumCircuit(n)
        ops = []
        for _ in range(rng.randint(1, 30)):
            name = rng.choice([g for g in unitary if table[g].num_qubits <= n])
            gate = table[name]
            params = [rng.uniform(-7, 7) for _ in gate.params]
            wires = rng.sample(range(n), gate.num_qubits)
            qc.append(gate.base_class(*params) if params else gate.base_class(), wires)
            ops.append([name, params, wires])
        phase = rng.uniform(-3, 3) if index % 4 == 0 else 0.0
        qc.global_phase += phase
        result.append({"numQubits": n, "globalPhase": phase, "ops": ops,
                       "amplitudes": pairs(Statevector(qc).data)})
    return result


def counted_circuits(count=12, shots=20000):
    """Circuits with measurements and resets in the middle, sampled by Qiskit."""
    rng = random.Random(7)
    table = get_standard_gate_name_mapping()
    names = ["h", "x", "sx", "t", "rx", "ry", "cx", "cz", "crx", "rzz", "swap"]
    result = []
    for index in range(count):
        n = rng.randint(2, 4)
        qc = QuantumCircuit(n, n)
        ops = []
        for _ in range(rng.randint(8, 16)):
            roll = rng.random()
            if roll < 0.18:
                q = rng.randrange(n)
                c = rng.randrange(n)
                qc.measure(q, c)
                ops.append(["measure", [], [q], [c]])
            elif roll < 0.25:
                q = rng.randrange(n)
                qc.reset(q)
                ops.append(["reset", [], [q], []])
            else:
                name = rng.choice(names)
                gate = table[name]
                params = [rng.uniform(-3, 3) for _ in gate.params]
                wires = rng.sample(range(n), gate.num_qubits)
                qc.append(gate.base_class(*params) if params else gate.base_class(), wires)
                ops.append([name, params, wires, []])
        for q in range(n):
            qc.measure(q, q)
            ops.append(["measure", [], [q], [q]])
        simulator = BasicSimulator()
        counts = simulator.run(transpile(qc, simulator), shots=shots, seed_simulator=index).result().get_counts()
        result.append({"numQubits": n, "ops": ops, "counts": counts})
    return result


if __name__ == "__main__":
    write("gates.json", {"gates": gates()})
    write("circuits.json", {"circuits": random_circuits()})
    write("counts.json", {"shots": 20000, "circuits": counted_circuits()})
    print("fixtures written")
