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
