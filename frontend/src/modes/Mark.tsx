const MARKS = {
  right: { className: 'correct', icon: '✓', text: 'Right answer' },
  wrong: { className: 'wrong', icon: '✗', text: 'Your pick, wrong' },
  missed: { className: 'correct', icon: '✓', text: 'You missed this' },
  unanswered: { className: 'wrong', icon: '✗', text: 'Not answered' },
} as const

export type MarkKind = keyof typeof MARKS

/// What an answered option gets; an option that was neither picked nor correct gets no mark.
export const markOf = (picked: boolean, correct: boolean): MarkKind | null =>
  correct ? (picked ? 'right' : 'missed') : picked ? 'wrong' : null

export const markClass = (kind: MarkKind | null) => (kind ? ` ${MARKS[kind].className}` : '')

/// Icon plus words, so the result never depends on colour alone.
export function Mark({ kind }: { kind: MarkKind | null }) {
  if (!kind) return null
  const { className, icon, text } = MARKS[kind]
  return (
    <strong className={`mark ${className}`}>
      <span aria-hidden="true">{icon} </span>
      {text}
    </strong>
  )
}
