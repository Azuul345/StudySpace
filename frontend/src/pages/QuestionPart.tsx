import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, completePart, createAttempt } from '../api/client'
import type { Attempt } from '../api/client'
import { Async } from '../components/Async'
import { useLoad } from '../components/useLoad'
import { Session } from '../session/Session'
import { PART_LABELS, type PartProps } from './PathPage'

/// Parts 3 to 5: a practice session over the step's single, multi or scenario questions.
/// Answers are graded by the server and wrong ones feed the bank through the normal attempt flow.
/// Finishing the session marks the part done.
export function QuestionPart({ examCode, stepId, part }: PartProps) {
  // StrictMode runs effects twice in dev; keep one in-flight request so only one attempt is created.
  const started = useRef<{ key: string; promise: Promise<Attempt> } | null>(null)
  const key = `${examCode}/${stepId}/${part}`
  const load = useCallback(() => {
    if (started.current?.key === key) return started.current.promise
    const promise = createAttempt({ examCode, form: 'path', stepId, part })
    started.current = { key, promise }
    return promise
  }, [key, examCode, stepId, part])
  const attempt = useLoad(load)

  const [finished, setFinished] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onFinished = async () => {
    setFinished(true)
    try {
      await completePart(examCode, stepId, part, false)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.')
    }
  }

  return (
    <article>
      <h2>{PART_LABELS[part]}</h2>
      <Async state={attempt}>
        {(a) => (
          <>
            <Session key={a.attemptId} attempt={a} onFinished={() => void onFinished()} />
            {error && <p role="alert" className="error">Could not save your progress: {error}</p>}
            {finished && !error && <p role="status">Part complete.</p>}
            {finished && <p><Link className="button" to={`/exams/${encodeURIComponent(examCode)}/path`}>Back to the path</Link></p>}
          </>
        )}
      </Async>
    </article>
  )
}
