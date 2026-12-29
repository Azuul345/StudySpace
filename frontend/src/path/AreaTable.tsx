import { Link } from 'react-router-dom'
import type { AreaCount } from '../api/client'
import { expandAcronyms as x } from '../glossary/expand'

/// A step's study areas over everything answered so far, weakest first. A weak area links to its summary chapter.
/// Areas with nothing answered are left out: there is nothing to judge yet.
export function AreaTable({ examCode, stepId, passMark, areas }: { examCode: string; stepId: string; passMark: number; areas: AreaCount[] }) {
  const rows = areas
    .filter((a) => a.answered > 0)
    .sort((a, b) => a.correct / a.answered - b.correct / b.answered || b.answered - a.answered)
  const summary = `/exams/${encodeURIComponent(examCode)}/path/${encodeURIComponent(stepId)}/summary`
  return (
    <table>
      <thead>
        <tr><th scope="col">Area</th><th scope="col">Right</th><th scope="col">Verdict</th></tr>
      </thead>
      <tbody>
        {rows.map((a) => {
          const weak = (100 * a.correct) / a.answered < passMark
          const untried = a.total - a.answered
          return (
            <tr key={a.area} className={weak ? 'weak' : undefined}>
              <td>{x(a.area)}</td>
              <td>
                {a.correct} of {a.answered}
                {untried > 0 && <span className="muted"> ({untried} not tried)</span>}
              </td>
              <td>
                {weak ? <Link to={`${summary}?area=${encodeURIComponent(a.area)}`} aria-label={`Study ${a.area}`}>Study more</Link> : 'Good'}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
