import type { RunResult } from '../execute.ts'
import { Tex } from './Prose.tsx'

const SHOWN = 64

function Bars({ values, total, format, ket = false }: { values: Record<string, number>; total: number; format: (v: number) => string; ket?: boolean }) {
  const all = Object.entries(values)
  const top = all.length > SHOWN ? [...all].sort((a, b) => b[1] - a[1]).slice(0, SHOWN) : all
  top.sort(([a], [b]) => a.localeCompare(b))
  return (
    <>
      <table>
        <tbody>
          {top.map(([bits, value]) => (
            <tr key={bits}>
              <th scope="row">{ket ? <Tex latex={`\\lvert ${bits}\\rangle`} plain={bits} /> : bits}</th>
              <td className="bar-cell"><div className="bar" style={{ width: `${(100 * value) / total}%` }} /></td>
              <td>{format(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {all.length > SHOWN && <p>Showing the {SHOWN} most frequent of {all.length} outcomes.</p>}
    </>
  )
}

type Props = { result: RunResult | null; stale: boolean; running: boolean; error: string | null }

export function Results({ result, stale, running, error }: Props) {
  let body
  if (running) body = <p>Running…</p>
  else if (error) body = <p className="error">{error}</p>
  else if (stale) body = <p>The circuit changed. Run again to see results.</p>
  else if (!result) body = <p>Press Run to simulate this circuit.</p>
  else {
    const shots = Object.values(result.counts).reduce((a, b) => a + b, 0)
    body = (
      <>
        <p>{result.autoMeasured ? 'In each result the rightmost bit is q0.' : 'In the counts the rightmost bit is c0, the first classical wire. In the state probabilities it is q0.'}</p>
        {result.autoMeasured && <p>No measure gates, so every qubit was measured at the end.</p>}
        <h3>Counts from {shots} shots</h3>
        <Bars values={result.counts} total={shots} format={String} />
        {result.probabilities && (
          <>
            <h3>State probabilities</h3>
            <Bars ket values={result.probabilities} total={1} format={p => `${(100 * p).toFixed(1)}%`} />
          </>
        )}
        {result.note && <p>{result.note}</p>}
      </>
    )
  }
  return (
    <section className="results" aria-label="Results">
      <h2>Results</h2>
      {body}
    </section>
  )
}
