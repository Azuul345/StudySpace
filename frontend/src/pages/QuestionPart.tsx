import { useState } from 'react'
import { ApiError, completePart, getPath } from '../api/client'
import type { PathData } from '../api/client'
import { Async } from '../components/Async'
import { useResumableAttempt } from '../components/useResumableAttempt'
import { NextLinks } from '../path/PathNav'
import { Session } from '../session/Session'
import { PART_LABELS, type PartProps } from './PathPage'

/// Parts 3 to 5: a practice session over the step's single, multi or scenario questions.
/// Answers are graded by the server and wrong ones feed the bank through the normal attempt flow.
/// Finishing the session marks the part done. The same screen runs the practice of a step's missed questions.
export function QuestionPart({ examCode, stepId, part }: PartProps) {
  const attempt = useResumableAttempt(examCode, stepId, part)

  const [saved, setSaved] = useState<PathData | null>(null)
  const [settled, setSettled] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const step = saved?.steps.find((s) => s.id === stepId)

  const onFinished = async () => {
    try {
      // Missed-question practice is not a part of the path: just read what it changed.
      setSaved(part === 'missed' ? await getPath(examCode) : await completePart(examCode, stepId, part, false))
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
                    {!error && (
                      <p role="status">
                        {part !== 'missed'
                          ? 'Part complete.'
                          : step?.status === 'complete'
                            ? 'Practice done. The step check is passed.'
                            : `Practice done. ${step?.questions?.correct ?? 0} of ${step?.questions?.total ?? 0} step questions are right; the step passes at ${step?.passMarkPercent ?? 80}%.`}
                      </p>
                    )}
                    <NextLinks examCode={examCode} stepId={stepId} part={part === 'missed' ? 'check' : part} data={saved ?? undefined} />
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
