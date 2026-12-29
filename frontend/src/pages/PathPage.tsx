import { expandAcronyms as x } from '../glossary/expand'
import { useCallback, useState, type ComponentType } from 'react'
import { QuestionPart } from './QuestionPart'
import { Link, useParams } from 'react-router-dom'
import { ApiError, completePart, getPath, type PathData, type PathStep } from '../api/client'
import { Async } from '../components/Async'
import { useLoad } from '../components/useLoad'
import { NameIt } from '../modes/NameIt'
import { AreaTable } from '../path/AreaTable'
import { Check } from '../path/Check'
import { DecisionCard } from '../path/DecisionCard'
import { StepSummary } from '../path/StepSummary'
import { NextLinks } from '../path/PathNav'
import { TryIt } from '../path/TryIt'

export const PART_LABELS: Record<string, string> = {
  summary: 'Summary',
  nameIt: 'Name it',
  services: 'Services',
  single: 'Single answer questions',
  multi: 'Multiple answer questions',
  scenario: 'Scenario questions',
  decisionCard: 'Decision card',
  check: 'Step check',
  tryIt: 'Try it (optional)',
  missed: 'Missed questions',
}

/// What a part screen receives. T5 to T8 register one component per part in PART_VIEWS.
export interface PartProps {
  examCode: string
  stepId: string
  part: string
  /// Marks the part done (or skipped) and returns to the path.
  onComplete: (skipped?: boolean) => Promise<void>
}

function Placeholder({ part, onComplete }: PartProps) {
  const [error, setError] = useState<string | null>(null)
  const done = async () => {
    try {
      await onComplete(false)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.')
    }
  }
  return (
    <article>
      <h2>{PART_LABELS[part]}</h2>
      <p>This part is not built yet.</p>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="forward">
        <button type="button" onClick={done}>Mark done</button>
      </div>
    </article>
  )
}

/// Part key -> screen. Missing keys fall back to the placeholder.
export const PART_VIEWS: Partial<Record<string, ComponentType<PartProps>>> = {
  single: QuestionPart,
  multi: QuestionPart,
  scenario: QuestionPart,
  summary: StepSummary,
  nameIt: NameIt,
  services: NameIt,
  decisionCard: DecisionCard,
  check: Check,
  tryIt: TryIt,
  missed: QuestionPart,
}

/// Every part can be opened again; finished ones read Review (read-only parts) or Repeat. Repeating never lowers progress.
const verb = (p: { part: string; status: string }) =>
  p.status === 'todo' ? 'Open' : p.part === 'summary' || p.part === 'decisionCard' ? 'Review' : 'Repeat'

const isLocked = (path: PathData, stepId: string, part: string) => {
  const step = path.steps.find((s) => s.id === stepId)
  const index = step?.parts.findIndex((p) => p.part === part) ?? -1
  if (!step || index < 0 || part === 'tryIt') return false
  return step.parts.slice(0, index).some((p) => p.part !== 'tryIt' && p.status === 'todo')
}

/// The count shown on a part's row: its question section, or on the check row the questions only the check asks.
function RowCount({ step, part }: { step: PathStep; part: string }) {
  // The check draws on every question of the step, so its row counts them all, not only the ones kept back for it.
  if (part === 'check' && step.parts.length > 1 && step.questions) {
    const { correct, total } = step.questions
    return (
      <span className="muted row-count">
        All step questions: {correct} / {total} correct, {Math.ceil((total * step.passMarkPercent) / 100)} to pass
      </span>
    )
  }
  const section = step.questions?.sections.find((s) => s.part === part)
  if (!section) return null
  return (
    <span className="muted row-count">
      {part === 'check' && (step.parts.length === 1 ? 'SAA preview questions: ' : 'Only in the step check: ')}
      {section.correct} / {section.total} correct
    </span>
  )
}

/// Which steps are folded is a per-browser convenience, so unreadable or blocked storage just means all open.
const foldKey = (code: string) => `studyspace.foldedSteps.${code}`

function readFolded(code: string): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(foldKey(code)) ?? '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}

export function PathPage() {
  const { code = '' } = useParams()
  const load = useCallback(() => getPath(code), [code])
  const state = useLoad(load)
  const [override, setOverride] = useState<PathData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [folded, setFolded] = useState(() => readFolded(code))

  const toggle = (stepId: string) => {
    const next = folded.includes(stepId) ? folded.filter((id) => id !== stepId) : [...folded, stepId]
    setFolded(next)
    try {
      localStorage.setItem(foldKey(code), JSON.stringify(next))
    } catch {
      // Storage is unavailable: the choice still applies while this page is open.
    }
  }

  const skip = async (stepId: string, part: string) => {
    setError(null)
    try {
      setOverride(await completePart(code, stepId, part, true))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.')
    }
  }

  return (
    <section>
      <header className="page-head">
        <h1>Guided path</h1>
        <p className="lede"><Link to={`/exams/${encodeURIComponent(code)}`}>{code}</Link></p>
      </header>
      <Async state={state}>
        {(loaded) => {
          const path = override ?? loaded
          if (path.steps.length === 0) return <p>This exam has no guided path.</p>
          const base = `/exams/${encodeURIComponent(code)}/path`
          return (
            <>
              <p>
                Overall <strong>{path.overallPercent}%</strong>
              </p>
              {path.saaReady ? (
                <p role="status"><strong>SAA-ready!</strong> All {path.stepsExpected ?? 11} steps are done and the final mix is at 80% or more.</p>
              ) : (
                path.stepsDone !== undefined && (
                  <p>{path.stepsDone} of {path.stepsExpected ?? 11} steps done, {path.percentToGo ?? 100 - path.overallPercent}% to go</p>
                )
              )}
              <progress aria-label="Overall progress" value={path.overallPercent} max={100} role="progressbar" aria-valuenow={path.overallPercent} />
              <p className="muted">The parts of a step are done in order. Continue opens the next one for you.</p>
              {path.next ? (
                <p>
                  <Link className="btn btn-primary btn-lg" to={`${base}/${encodeURIComponent(path.next.stepId)}/${encodeURIComponent(path.next.part)}`}>
                    Continue
                  </Link>
                </p>
              ) : (
                <p>
                  {path.steps.length < (path.stepsExpected ?? 11)
                    ? 'No more parts to open for now: the remaining steps are not available yet.'
                    : 'Nothing left on the path.'}
                </p>
              )}
              <p>
                <Link className="button" to={`/exams/${encodeURIComponent(code)}/weak-spots`}>Review weak spots</Link>
              </p>
              {path.next && path.steps.findIndex((s) => s.id === path.next!.stepId) > path.steps.findIndex((s) => s.warnOnContinue) && path.steps.some((s) => s.warnOnContinue) && (
                <p className="muted">An earlier step is not yet complete. You can carry on and come back to retry its check.</p>
              )}
              {error && <p role="alert" className="error">{error}</p>}
              {path.steps.map((step) => {
                const other = step.questions?.sections.find((s) => s.part === 'other')
                return (
                <article key={step.id}>
                  <div className="step-head">
                    <h2>
                      <button type="button" className="step-toggle" aria-expanded={!folded.includes(step.id)} onClick={() => toggle(step.id)}>
                        {x(step.title)}
                      </button>
                    </h2>
                    {step.questions && (
                      <p className="muted step-count">{step.questions.correct} / {step.questions.total} correct</p>
                    )}
                  </div>
                  <p className="muted">{step.percent}%</p>
                  <div hidden={folded.includes(step.id)}>
                    {step.warnOnContinue && (
                      <p>
                        Not yet complete: best check score {step.bestCheckScore ?? 0}%, pass mark {step.passMarkPercent}%.{' '}
                        <Link to={`${base}/${encodeURIComponent(step.id)}/check`}>Retry the check</Link>
                      </p>
                    )}
                    <ul>
                      {step.parts.map((p, i) => {
                        const isNext = path.next?.stepId === step.id && path.next.part === p.part
                        const locked = p.status === 'todo' && !isNext && isLocked(path, step.id, p.part)
                        const label = p.status === 'todo' ? (isNext ? 'next' : locked ? 'locked' : 'open') : p.status
                        // A step with one part is the final mix.
                        const name = step.parts.length === 1 ? 'Final mix' : (PART_LABELS[p.part] ?? p.part)
                        return (
                          <li key={p.part}>
                            <span>{i + 1}. {name}</span> <span className="pill">{label}</span>{' '}
                            <Link className="btn" aria-label={`${verb(p)} ${name}`} to={`${base}/${encodeURIComponent(step.id)}/${encodeURIComponent(p.part)}`}>
                              {verb(p)}
                            </Link>{' '}
                            {p.status === 'todo' && !locked && (
                              <button type="button" onClick={() => skip(step.id, p.part)}>Skip</button>
                            )}{' '}
                            <RowCount step={step} part={p.part} />
                            {p.part === 'check' && step.parts.length > 1 && p.status !== 'todo' && step.questions && step.questions.correct < step.questions.total && (
                              <>
                                {' '}
                                <Link className="btn" to={`${base}/${encodeURIComponent(step.id)}/missed`}>
                                  Practice missed questions
                                </Link>
                              </>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                    {other && <p className="muted">Other questions: {other.correct} / {other.total} correct</p>}
                    {step.parts.length > 1 && step.areas?.some((a) => a.answered > 0) && (
                      <details className="step-areas">
                        <summary>Areas to review</summary>
                        <AreaTable examCode={code} stepId={step.id} passMark={step.passMarkPercent} areas={step.areas} />
                      </details>
                    )}
                  </div>
                </article>
                )
              })}
            </>
          )
        }}
      </Async>
    </section>
  )
}

export function PartPage() {
  const { code = '', stepId = '', part = '' } = useParams()
  if (!(part in PART_LABELS)) {
    return <section><p>Unknown part.</p><Link to={`/exams/${encodeURIComponent(code)}/path`}>Back to the path</Link></section>
  }
  return <PartScreen key={`${stepId}/${part}`} code={code} stepId={stepId} part={part} />
}

/// One part of one step. Once the part is saved the screen is replaced by the forward and back buttons.
function PartScreen({ code, stepId, part }: { code: string; stepId: string; part: string }) {
  const [saved, setSaved] = useState<{ path: PathData; skipped: boolean } | null>(null)
  const View = PART_VIEWS[part] ?? Placeholder
  const onComplete = async (skipped = false) => {
    setSaved({ path: await completePart(code, stepId, part, skipped), skipped })
  }
  return (
    <section>
      <p><Link to={`/exams/${encodeURIComponent(code)}/path`}>Back to path</Link></p>
      {saved ? (
        <article>
          <h2>{PART_LABELS[part]}</h2>
          <p role="status">{saved.skipped ? 'Part skipped.' : 'Part complete.'}</p>
          <NextLinks examCode={code} stepId={stepId} part={part} data={saved.path} />
        </article>
      ) : (
        <View examCode={code} stepId={stepId} part={part} onComplete={onComplete} />
      )}
    </section>
  )
}
