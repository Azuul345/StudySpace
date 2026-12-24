import { useCallback, useRef, useState } from 'react'
import { ApiError, completePart, createAttempt } from '../api/client'
import type { Attempt, AttemptSummary, PathData, PathStep } from '../api/client'
import { Async } from '../components/Async'
import { useLoad } from '../components/useLoad'
import { CheckAreas } from './CheckAreas'
import { NextLinks, usePath } from './PathNav'
import { Session } from '../session/Session'
import { PART_LABELS, type PartProps } from '../pages/PathPage'

/// Part 7: the step check. The server picks the questions, grades them and keeps the best score;
/// this screen only shows the result against the pass mark. Below the pass mark the next step stays open (soft gate).
export function Check({ examCode, stepId, part }: PartProps) {
  const [round, setRound] = useState(0)
  const paths = usePath(examCode)
  // A step with only a check is the final mix.
  const isMix = paths.status === 'ready' && paths.data?.steps.find((s) => s.id === stepId)?.parts.length === 1
  const started = useRef<{ key: string; promise: Promise<Attempt> } | null>(null)
  const key = `${examCode}/${stepId}/${round}`
  const load = useCallback(() => {
    if (started.current?.key === key) return started.current.promise
    const promise = createAttempt({ examCode, form: 'path', stepId, part: 'check' })
    started.current = { key, promise }
    return promise
  }, [key, examCode, stepId])
  const attempt = useLoad(load)

  const [result, setResult] = useState<{ path: PathData; step: PathStep | undefined; percent: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [finished, setFinished] = useState<AttemptSummary | null>(null)

  const onFinished = async (summary: AttemptSummary) => {
    setError(null)
    setFinished(summary)
    try {
      const path = await completePart(examCode, stepId, part, false, summary.attemptId)
      setResult({ path, step: path.steps.find((s) => s.id === stepId), percent: summary.percent })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.')
    }
  }

  const retry = () => {
    setResult(null)
    setFinished(null)
    setError(null)
    setRound((r) => r + 1)
  }

  return (
    <article>
      <h2>{isMix ? 'Final mix' : PART_LABELS[part]}</h2>
      <Async state={attempt}>
        {(a) => (
          <>
            <Session
              key={a.attemptId}
              attempt={a}
              onFinished={(s) => void onFinished(s)}
              after={
                <>
                  {result?.step && <Result examCode={examCode} stepId={stepId} path={result.path} step={result.step} percent={result.percent} onRetry={retry} />}
                  {finished && (result || error) && <CheckAreas steps={result?.step?.parts.length === 1 ? result.path.steps : undefined} examCode={examCode} stepId={stepId} passMark={result?.step?.passMarkPercent ?? 80} questions={a.questions} summary={finished} />}
                </>
              }
            />
            {error && <p role="alert" className="error">Could not save your score: {error}</p>}
          </>
        )}
      </Async>
    </article>
  )
}

function Result({ examCode, stepId, path, step, percent, onRetry }: { examCode: string; stepId: string; path: PathData; step: PathStep; percent: number; onRetry: () => void }) {
  const passed = step.status === 'complete'
  return (
    <>
      <p role="status">
        You scored <strong>{percent}%</strong> (pass mark {step.passMarkPercent}%).{' '}
        {passed ? 'Step complete.' : `Not yet complete. Your best score is ${step.bestCheckScore ?? 0}%.`}
      </p>
      {!passed && <p><button type="button" onClick={onRetry}>Retry the check</button></p>}
      <NextLinks examCode={examCode} stepId={stepId} part="check" data={path} />
    </>
  )
}
