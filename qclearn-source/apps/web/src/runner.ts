/** Runs circuits off the page thread. Cancelling throws the worker away. */
import type { Doc } from './document.ts'
import type { RunResult } from './execute.ts'

export type Runner = {
  run(doc: Doc, shots: number): Promise<RunResult>
  cancel(): void
}

export function createRunner(): Runner {
  let worker: Worker | null = null
  let reject: ((error: Error) => void) | null = null

  function cancel(message = 'cancelled') {
    worker?.terminate()
    worker = null
    reject?.(new Error(message))
    reject = null
  }

  return {
    cancel: () => cancel(),
    run(doc, shots) {
      cancel()
      worker ??= new Worker(new URL('./run.worker.ts', import.meta.url), { type: 'module' })
      const current = worker
      return new Promise((resolve, fail) => {
        reject = fail
        current.onmessage = event => {
          reject = null
          if (event.data.error) fail(new Error(event.data.error))
          else resolve(event.data.result)
        }
        // A worker that dies without answering has usually run out of memory.
        current.onerror = () => cancel('The run failed. The circuit may be too large for this device.')
        current.postMessage({ doc, shots })
      })
    },
  }
}
