import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, completePart, createAttempt } from '../api/client'
import type { Attempt, AttemptSummary, PathStep } from '../api/client'
import { Async } from '../components/Async'
import { useLoad } from '../components/useLoad'
import { Session } from '../session/Session'
import { PART_LABELS, type PartProps } from '../pages/PathPage'

/// Part 7: the step check. The server picks the questions, grades them and keeps the best score;
/// this screen only shows the result against the pass mark. Below the pass mark the next step stays open (soft gate).
export function Check({ examCode, stepId, part }: PartProps) {
  const [round, setRound] = useState(0)
  const started = useRef<{ key: string; promise: Promise<Attempt> } | null>(null)
  const key = `${examCode}/${stepId}/${round}`
  const load = useCallback(() => {
    if (started.current?.key === key) return started.current.promise
    const promise = createAttempt({ examCode, form: 'path', stepId, part: 'check' })
    started.current = { key, promise }
    return promise
  }, [key, examCode, stepId])
  const attempt = useLoad(load)

  const [result, setResult] = useState<{ step: PathStep | undefined; percent: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const onFinished = async (summary: AttemptSummary) => {
    setError(null)
    try {
      const path = await completePart(examCode, stepId, part, false, summary.attemptId)
      setResult({ step: path.steps.find((s) => s.id === stepId), percent: summary.percent })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.')
    }
  }

  const retry = () => {
    setResult(null)
    setError(null)
    setRound((r) => r + 1)
  }
  const back = `/exams/${encodeURIComponent(examCode)}/path`

  return (
    <article>
      <h2>{PART_LABELS[part]}</h2>
      <Async state={attempt}>
        {(a) => (
          <>
            <Session key={a.attemptId} attempt={a} onFinished={(s) => void onFinished(s)} />
            {error && <p role="alert" className="error">Could not save your score: {error}</p>}
            {result?.step && <Result step={result.step} percent={result.percent} back={back} onRetry={retry} />}
          </>
        )}
      </Async>
    </article>
  )
}

function Result({ step, percent, back, onRetry }: { step: PathStep; percent: number; back: string; onRetry: () => void }) {
  const passed = step.status === 'complete'
  return (
    <>
      <p role="status">
        You scored <strong>{percent}%</strong> (pass mark {step.passMarkPercent}%).{' '}
        {passed ? 'Step complete.' : `Not yet complete. Your best score is ${step.bestCheckScore ?? 0}%.`}
      </p>
      {!passed && (
        <p>
          <button type="button" onClick={onRetry}>Retry the check</button>{' '}
          <Link to={back}>Continue to the next step</Link>
        </p>
      )}
      {passed && <p><Link className="button" to={back}>Back to the path</Link></p>}
    </>
  )
}
