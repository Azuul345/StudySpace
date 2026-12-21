import type { Question } from '../api/client'
import { formatCorrect } from '../session/formatCorrect'

export type VerdictState = 'ok' | 'bad' | 'skipped'

const TEXT: Record<VerdictState, { icon: string; word: string }> = {
  ok: { icon: '✓', word: 'Correct' },
  bad: { icon: '✗', word: 'Incorrect' },
  skipped: { icon: '–', word: 'Unanswered' },
}

/// Icon plus word, so the verdict never depends on colour alone.
export function Verdict({ state }: { state: VerdictState }) {
  return (
    <strong className={`verdict ${state}`}>
      <span className="verdict-icon" aria-hidden="true">{TEXT[state].icon}</span>
      <span>{TEXT[state].word}</span>
    </strong>
  )
}

/// "Your answer" and "Correct answer" as two separate, labelled blocks (no "Your answer" when nothing was given).
export function AnswerCompare({ question, given, correct }: { question: Question; given?: unknown; correct: unknown }) {
  const yours = given ? formatCorrect(question, given) : ''
  return (
    <dl className="answers">
      {yours && (
        <div className="answer-given">
          <dt>Your answer</dt>
          <dd>{yours}</dd>
        </div>
      )}
      <div className="answer-right">
        <dt>Correct answer</dt>
        <dd>{formatCorrect(question, correct)}</dd>
      </div>
    </dl>
  )
}
