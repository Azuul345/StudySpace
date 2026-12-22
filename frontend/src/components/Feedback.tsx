import type { Question } from '../api/client'
import { formatCorrect } from '../session/formatCorrect'
import { Caveat } from './Caveat'
import { Verdict, type VerdictState } from './Verdict'

/// The server writes explanations as a reason followed by one quoted remark per option ("X" is correct: ... "Y" is wrong: ...).
/// Text before the first quoted remark is the reason; each quoted remark gets its own line.
export function splitExplanation(text: string) {
  const parts = text.trim().split(/(?<=[.!?])\s+(?=")/)
  const remarks = parts.filter((p) => p.startsWith('"'))
  const reason = parts.filter((p) => !p.startsWith('"')).join(' ')
  return { remarks, reason }
}

interface FeedbackProps {
  question: Question
  state: VerdictState
  given?: unknown
  correct: unknown
  explanation: string
  caveat?: string | null
}

/// One fixed layout for answer feedback, in-session and in the Review list:
/// verdict, your answer, option by option, correct answer, why, caveat. Rows without content are left out.
export function Feedback({ question, state, given, correct, explanation, caveat }: FeedbackProps) {
  const { remarks, reason } = splitExplanation(explanation)
  const yours = state !== 'ok' && given ? formatCorrect(question, given) : ''
  return (
    <div className="feedback-rows">
      <p className="feedback-row"><Verdict state={state} /></p>
      {yours && (
        <section className="feedback-row answer-given">
          <h4>Your answer</h4>
          <p>{yours}</p>
        </section>
      )}
      {remarks.length > 0 && (
        <section className="feedback-row">
          <h4>Option by option</h4>
          <ul>{remarks.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </section>
      )}
      {state !== 'ok' && (
        <section className="feedback-row answer-right">
          <h4>Correct answer</h4>
          <p>{formatCorrect(question, correct)}</p>
        </section>
      )}
      {reason && (
        <section className="feedback-row">
          <h4>Why</h4>
          <p>{reason}</p>
        </section>
      )}
      <Caveat text={caveat} />
    </div>
  )
}
