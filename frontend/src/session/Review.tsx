import type { ReactNode } from 'react'
import type { AttemptSummary, Question } from '../api/client'
import { Caveat } from '../components/Caveat'
import { ModeSwitch } from '../components/ModeSwitch'
import { useStudyMode } from '../components/studyMode'
import { formatCorrect } from './formatCorrect'

/// Result of a finished attempt: score, then every question with the right answer and explanation.
export function Review({ summary, questions, timedOut, after }: { summary: AttemptSummary; questions: Question[]; timedOut?: boolean; after?: ReactNode }) {
  const byId = new Map(questions.map((q) => [q.id, q]))
  const [mode, setMode] = useStudyMode()
  return (
    <section>
      <h1>Review</h1>
      <ModeSwitch mode={mode} onChange={setMode} />
      {timedOut && <p role="status">Time is up. Your exam was submitted automatically.</p>}
      <p className="score">
        {summary.correct} of {summary.total} correct ({summary.percent}%)
        {summary.answered < summary.total && <small> · {summary.total - summary.answered} unanswered</small>}
      </p>
      {after}
      <ol className="review">
        {summary.results.map((r) => {
          const question = byId.get(r.questionId)
          return (
            <li key={r.questionId}>
              <p>
                <strong>{r.answered ? (r.isCorrect ? 'Correct' : 'Incorrect') : 'Unanswered'}</strong> · {r.prompt}
              </p>
              {question && !r.isCorrect && <p>Answer: {formatCorrect(question, r.correct)}</p>}
              <p>{mode === 'simple' && r.simpleExplanation ? r.simpleExplanation : r.explanation}</p>
              <Caveat text={r.caveat} />
            </li>
          )
        })}
      </ol>
    </section>
  )
}
