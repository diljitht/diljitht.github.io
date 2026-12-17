import type { Lesson } from '../learn.ts'
import { algorithms } from './algorithms.ts'
import { entanglement } from './entanglement.ts'
import { gates } from './gates.ts'
import { interference } from './interference.ts'
import { measurement } from './measurement.ts'
import { qubit } from './qubit.ts'
import { superposition } from './superposition.ts'
import { threeQubits } from './three-qubits.ts'
import { twoQubits } from './two-qubits.ts'

export const LESSONS: Lesson[] = [qubit, superposition, gates, measurement, twoQubits, entanglement, interference, threeQubits, algorithms]
