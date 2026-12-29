import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, completePart } from '../api/client'
import type { AttemptSummary, PathData, PathStep } from '../api/client'
import { Async } from '../components/Async'
import { useResumableAttempt } from '../components/useResumableAttempt'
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
  const attempt = useResumableAttempt(examCode, stepId, 'check', round)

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
                  {finished && (result || error) && <CheckAreas steps={result?.step?.parts.length === 1 ? result.path.steps : undefined} examCode={examCode} stepId={stepId} passMark={result?.step?.passMarkPercent ?? 80} questions={a.questions} summary={finished} whole={result?.step?.areas} />}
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
      {step.parts.length > 1 && percent < 100 && (
        <p><Link className="btn" to={`/exams/${encodeURIComponent(examCode)}/path/${encodeURIComponent(stepId)}/missed`}>Practice missed questions</Link></p>
      )}
      <NextLinks examCode={examCode} stepId={stepId} part="check" data={path} />
    </>
  )
}
