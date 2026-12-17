import { execute } from './execute.ts'
import type { Doc } from './document.ts'

self.onmessage = (event: MessageEvent<{ doc: Doc; shots: number }>) => {
  try {
    self.postMessage({ result: execute(event.data.doc, event.data.shots) })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) })
  }
}
