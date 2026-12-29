import { expandAcronyms as x } from '../glossary/expand'
import { Link } from 'react-router-dom'
import type { AreaCount, AttemptSummary, Question } from '../api/client'
import { AreaTable } from './AreaTable'

/// How things went per study area (a question's first tag), weakest first, with where to study.
/// `whole` covers every answer in the step; without it only this check attempt is counted.
/// The final mix passes `steps`: it spans the whole path, so its areas are the steps and there is no lesson to link to.
export function CheckAreas({ examCode, stepId, passMark, questions, summary, steps, whole }: { examCode: string; stepId: string; passMark: number; questions: Question[]; summary: AttemptSummary; steps?: { title: string; topicIds: number[] }[]; whole?: AreaCount[] }) {
  const areaOf = new Map(questions.map((q) => [q.id, steps ? steps.find((s) => s.topicIds.includes(q.topicId))?.title : q.tags[0]]))
  const areas = new Map<string, { right: number; total: number }>()
  for (const r of summary.results) {
    const name = areaOf.get(r.questionId)
    if (!name) continue
    const a = areas.get(name) ?? { right: 0, total: 0 }
    areas.set(name, { right: a.right + (r.isCorrect ? 1 : 0), total: a.total + 1 })
  }
  const exam = `/exams/${encodeURIComponent(examCode)}`
  const step = `${exam}/path/${encodeURIComponent(stepId)}`
  if (!steps && whole?.some((a) => a.answered > 0)) {
    return (
      <section className="check-areas">
        <h2>Your areas</h2>
        <p className="muted">Counts your latest answer to every question in this step.</p>
        <AreaTable examCode={examCode} stepId={stepId} passMark={passMark} areas={whole} />
        <p>
          Study: <Link to={`${step}/summary`}>Summary</Link> · <Link to={`${step}/decisionCard`}>Decision card</Link> ·{' '}
          <Link to={`${exam}/weak-spots`}>Review weak spots</Link>
        </p>
      </section>
    )
  }
  if (areas.size === 0) return null
  const rows = [...areas].sort(([, a], [, b]) => a.right / a.total - b.right / b.total || b.total - a.total)
  return (
    <section className="check-areas">
      <h2>Your areas</h2>
      <table>
        <thead>
          <tr><th scope="col">{steps ? 'Step' : 'Area'}</th><th scope="col">Right</th><th scope="col">Verdict</th></tr>
        </thead>
        <tbody>
          {rows.map(([name, a]) => {
            const weak = (100 * a.right) / a.total < passMark
            return (
              <tr key={name} className={weak ? 'weak' : undefined}>
                <td>{x(name)}</td>
                <td>{a.right} of {a.total}</td>
                <td>{weak ? 'Study more' : 'Good'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p>
        Study:{' '}
        {!steps && (
          <>
            <Link to={`${step}/summary`}>Summary</Link> · <Link to={`${step}/decisionCard`}>Decision card</Link> ·{' '}
          </>
        )}
        <Link to={`${exam}/weak-spots`}>Review weak spots</Link>
      </p>
    </section>
  )
}
