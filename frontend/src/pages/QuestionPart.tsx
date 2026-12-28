import { useState } from 'react'
import { ApiError, completePart } from '../api/client'
import type { PathData } from '../api/client'
import { Async } from '../components/Async'
import { useResumableAttempt } from '../components/useResumableAttempt'
import { NextLinks } from '../path/PathNav'
import { Session } from '../session/Session'
import { PART_LABELS, type PartProps } from './PathPage'

/// Parts 3 to 5: a practice session over the step's single, multi or scenario questions.
/// Answers are graded by the server and wrong ones feed the bank through the normal attempt flow.
/// Finishing the session marks the part done.
export function QuestionPart({ examCode, stepId, part }: PartProps) {
  const attempt = useResumableAttempt(examCode, stepId, part)

  const [saved, setSaved] = useState<PathData | null>(null)
  const [settled, setSettled] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onFinished = async () => {
    try {
      setSaved(await completePart(examCode, stepId, part, false))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.')
    }
    setSettled(true)
  }

  return (
    <article>
      <h2>{PART_LABELS[part]}</h2>
      <Async state={attempt}>
        {(a) => (
          <>
            <Session
              key={a.attemptId}
              attempt={a}
              onFinished={() => void onFinished()}
              after={
                settled ? (
                  <>
                    {!error && <p role="status">Part complete.</p>}
                    <NextLinks examCode={examCode} stepId={stepId} part={part} data={saved ?? undefined} />
                  </>
                ) : undefined
              }
            />
            {error && <p role="alert" className="error">Could not save your progress: {error}</p>}
          </>
        )}
      </Async>
    </article>
  )
}
