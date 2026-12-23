import { expandAcronyms as x } from '../glossary/expand'
import type { Question } from '../api/client'
import { formatCorrect } from '../session/formatCorrect'
import { Caveat } from './Caveat'
import { Verdict, type VerdictState } from './Verdict'

/// Per-option explanations are one reason line, then one line per wrong option: "Option text" is wrong: reason.
/// Returns null for any other shape (other packs, true/false, matching) so the text is shown whole.
export function splitExplanation(question: Question, text: string) {
  const [reason, ...lines] = text.split('\n').map((l) => l.trim()).filter(Boolean)
  if (!lines.length || reason.startsWith('"')) return null
  const remarks: Record<string, string> = {}
  for (const line of lines) {
    const option = question.options?.find((o) => line.startsWith(`"${o.text}" is wrong:`))
    if (!option) return null
    remarks[option.id] = line
  }
  return { reason, remarks }
}

/// Types whose answer is marked on the question itself (see modes/Mark.tsx).
export const isMarked = (q: Question) => !!q.options || q.type === 'truefalse' || q.type === 'matching'

interface FeedbackProps {
  question: Question
  state: VerdictState
  given?: unknown
  correct: unknown
  explanation: string
  caveat?: string | null
}

/// One fixed layout for answer feedback, in-session and in the Review list: verdict, why each wrong pick is wrong,
/// the correct answer, why, caveat. What is already marked on the question itself is not repeated here.
export function Feedback({ question, state, given, correct, explanation, caveat }: FeedbackProps) {
  const marked = isMarked(question)
  const yours = !marked && state !== 'ok' && given ? formatCorrect(question, given) : ''
  const picked = (given as { selected?: string[] } | null | undefined)?.selected ?? []
  const right = (correct as { selected?: string[] } | null | undefined)?.selected ?? []
  const wrong = picked.filter((id) => !right.includes(id))
  const parsed = splitExplanation(question, explanation)
  // A wrong pick without its own remark means the text does not fit: show it all instead of dropping the reason.
  const split = parsed && wrong.every((id) => parsed.remarks[id]) ? parsed : null
  const reason = split ? split.reason : explanation.trim()
  return (
    <div className="feedback-rows">
      <p className="feedback-row"><Verdict state={state} /></p>
      {yours && (
        <section className="feedback-row answer-given">
          <h4>Your answer</h4>
          <p>{x(yours)}</p>
        </section>
      )}
      {split && wrong.length > 0 && (
        <section className="feedback-row answer-given">
          <h4>Why your pick is wrong</h4>
          {wrong.map((id) => <p key={id}>{x(split.remarks[id])}</p>)}
        </section>
      )}
      {state !== 'ok' && question.type !== 'matching' && (
        <section className="feedback-row answer-right">
          <h4>Correct answer</h4>
          <p>{x(formatCorrect(question, correct))}</p>
        </section>
      )}
      {reason && (
        <section className="feedback-row">
          <h4>Why</h4>
          <p className="explanation">{x(reason)}</p>
        </section>
      )}
      <Caveat text={caveat} />
    </div>
  )
}
