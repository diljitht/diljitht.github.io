export class QiskitError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'QiskitError'
  }
}
