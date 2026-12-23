import { expandAcronyms as x } from '../glossary/expand'
import type { ReactNode } from 'react'
import type { AttemptSummary, Question } from '../api/client'
import { Feedback, isMarked } from '../components/Feedback'
import { ModeSwitch } from '../components/ModeSwitch'
import { useStudyMode } from '../components/studyMode'
import { QuestionView } from './QuestionView'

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
          // Marked types are shown again with their marks; the prompt comes with them.
          const marked = question && isMarked(question)
          return (
            <li key={r.questionId} className={`review-item ${state}`}>
              {marked ? (
                <QuestionView question={{ ...question, prompt }} onSubmit={() => {}} disabled result={{ given: r.given, correct: r.correct }} />
              ) : (
                <p className="review-prompt">{x(prompt)}</p>
              )}
              {question ? (
                <Feedback
                  question={question}
                  state={state}
                  given={r.given}
                  correct={r.correct}
                  explanation={mode === 'simple' && r.simpleExplanation ? r.simpleExplanation : r.explanation}
                  caveat={r.caveat}
                />
              ) : (
                <p>{x(r.explanation)}</p>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
