import { useMemo } from 'react'
import type { Doc } from '../document.ts'
import { toPython } from '../python.ts'

type Props = { doc: Doc; shots: number; onExport: (code: string) => void }

/** The circuit as Qiskit code, with the button that saves it as a .py file below the code. */
export function PythonPanel({ doc, shots, onExport }: Props) {
  const code = useMemo(() => toPython(doc, shots), [doc, shots])
  return (
    <div className="python-pane">
      <pre className="code" tabIndex={0} aria-label="Python code for this circuit"><code>{code}</code></pre>
      <button type="button" className="export" onClick={() => onExport(code)}>Export</button>
    </div>
  )
}
