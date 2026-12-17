import { QiskitError } from './errors.ts'

/** Seeded random numbers in [0, 1) (mulberry32). */
export function random(seed: number = Math.floor(Math.random() * 2 ** 32)): () => number {
  if (!Number.isSafeInteger(seed) || seed < 0) throw new QiskitError('a seed must be a whole number of zero or more')
  // The high half is folded in, so seeds 2^32 apart still differ.
  let state = (seed ^ Math.imul(Math.floor(seed / 2 ** 32), 0x9e3779b1)) >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}
