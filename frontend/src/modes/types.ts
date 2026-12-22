import type { Answer, Question } from '../api/client'

export interface ModeProps {
  question: Question
  onSubmit: (answer: Answer) => void
  /// True once answered (or while submitting): inputs are locked.
  disabled?: boolean
  /// Set once graded (never during a timed exam): marks the answer on the question itself.
  result?: { given: unknown; correct: unknown }
}
