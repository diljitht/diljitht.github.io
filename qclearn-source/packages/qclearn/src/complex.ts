export type Complex = { re: number; im: number }
export type Matrix = Complex[][]

export const c = (re: number, im = 0): Complex => ({ re, im })
export const expi = (angle: number): Complex => ({ re: Math.cos(angle), im: Math.sin(angle) })
export const mul = (a: Complex, b: Complex): Complex => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
})
export const identity = (size: number): Matrix =>
  Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, col) => c(row === col ? 1 : 0)))
