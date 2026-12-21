import type { ReactNode } from 'react'
import type { AttemptSummary, Question } from '../api/client'
import { Caveat } from '../components/Caveat'
import { ModeSwitch } from '../components/ModeSwitch'
import { useStudyMode } from '../components/studyMode'
import { AnswerCompare, Verdict } from '../components/Verdict'

/// Result of a finished attempt: score, then every question with the right answer and explanation.
export function Review({ summary, questions, timedOut, after }: { summary: AttemptSummary; questions: Question[]; timedOut?: boolean; after?: ReactNode }) {
  const byId = new Map(questions.map((q) => [q.id, q]))
  const [mode, setMode] = useStudyMode()
  const hasSimple = summary.results.some((r) => r.simpleExplanation || byId.get(r.questionId)?.simplePrompt)
  return (
    <section>
      <h1>Review</h1>
      {hasSimple && <ModeSwitch mode={mode} onChange={setMode} />}
      {timedOut && <p role="status">Time is up. Your exam was submitted automatically.</p>}
      <p className="score">
        {summary.correct} of {summary.total} correct ({summary.percent}%)
        {summary.answered < summary.total && <small> · {summary.total - summary.answered} unanswered</small>}
      </p>
      {after}
      <ol className="review">
        {summary.results.map((r) => {
          const question = byId.get(r.questionId)
          const state = r.answered ? (r.isCorrect ? 'ok' : 'bad') : 'skipped'
          const prompt = mode === 'simple' && question?.simplePrompt ? question.simplePrompt : r.prompt
          return (
            <li key={r.questionId} className={`review-item ${state}`}>
              <p>
                <Verdict state={state} /> · {prompt}
              </p>
              {question && !r.isCorrect && <AnswerCompare question={question} given={r.given} correct={r.correct} />}
              <p>{mode === 'simple' && r.simpleExplanation ? r.simpleExplanation : r.explanation}</p>
              <Caveat text={r.caveat} />
            </li>
          )
        })}
      </ol>
    </section>
  )
}
