/** 8 qubits, 2000 mixed gates, 1024 shots. */
import { QuantumCircuit, Simulator, random } from '../src/index.ts'

const next = random(5)
const qc = new QuantumCircuit(8, 8)
const wire = () => Math.floor(next() * 8)
const other = (a: number) => (a + 1 + Math.floor(next() * 7)) % 8
for (let i = 0; i < 2000; i++) {
  const a = wire()
  const kind = i % 5
  if (kind === 0) qc.h(a)
  else if (kind === 1) qc.rx(next() * 6, a)
  else if (kind === 2) qc.cx(a, other(a))
  else if (kind === 3) qc.rz(next() * 6, a)
  else qc.cz(a, other(a))
}
for (let q = 0; q < 8; q++) qc.measure(q, q)

const start = performance.now()
new Simulator().run(qc, { shots: 1024, seed_simulator: 1 })
const ms = performance.now() - start
console.log(`8 qubits, 2000 gates, 1024 shots: ${ms.toFixed(0)} ms`)
if (ms > 2000) process.exit(1)
