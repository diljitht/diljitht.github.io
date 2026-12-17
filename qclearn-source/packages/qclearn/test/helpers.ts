import { expect } from 'vitest'
import type { Complex } from '../src/index.ts'

export type Pair = [number, number]

export function expectVectorClose(actual: Complex[], expected: Pair[], tolerance = 1e-10) {
  expect(actual.length).toBe(expected.length)
  let worst = 0
  actual.forEach((value, i) => {
    worst = Math.max(worst, Math.abs(value.re - expected[i][0]), Math.abs(value.im - expected[i][1]))
  })
  expect(worst).toBeLessThan(tolerance)
}

export function expectMatrixClose(actual: Complex[][], expected: Pair[][], tolerance = 1e-10) {
  expectVectorClose(actual.flat(), expected.flat(), tolerance)
}
