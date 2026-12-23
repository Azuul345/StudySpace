import { expandAcronyms as x } from '../glossary/expand'
import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { getPath, type PathData } from '../api/client'
import { useLoad } from '../components/useLoad'
import { PART_LABELS } from '../pages/PathPage'

const enc = encodeURIComponent
export const pathUrl = (code: string) => `/exams/${enc(code)}/path`
export const partUrl = (code: string, stepId: string, part: string) => `${pathUrl(code)}/${enc(stepId)}/${enc(part)}`

/// The path of an exam, or null when it has none (or the API cannot be reached).
export function usePath(code: string) {
  return useLoad(useCallback(() => Promise.resolve().then(() => getPath(code)).catch(() => null), [code]))
}

const hasSteps = (p: PathData | null | undefined): p is PathData => !!p && p.steps.length > 0

/// A "Back to path" link, shown only for exams that have a guided path.
export function BackToPath({ code }: { code: string }) {
  const state = usePath(code)
  if (state.status !== 'ready' || !hasSteps(state.data)) return null
  return <p><Link to={pathUrl(code)}>Back to path</Link></p>
}

/// Forward and back buttons for the end of a part or a session.
/// `data` is the path the server returned when the part was saved; without it the path is loaded.
/// `stepId`/`part` say where the user is: a next part in another step reads "Next step".
export function NextLinks({ examCode, stepId, part, data }: { examCode: string; stepId?: string; part?: string; data?: PathData }) {
  const loaded = useLoad(
    useCallback(() => (data ? Promise.resolve(data) : Promise.resolve().then(() => getPath(examCode)).catch(() => null)), [examCode, data]),
  )
  const path = loaded.status === 'ready' ? loaded.data : null
  const next = hasSteps(path) ? path.next : null
  const nextStep = next && path ? path.steps.find((s) => s.id === next.stepId) : undefined
  const tryIt = part === 'check' && path?.steps.find((s) => s.id === stepId)?.parts.find((p) => p.part === 'tryIt')?.status === 'todo'

  let label = ''
  if (next) {
    label =
      stepId && next.stepId !== stepId
        ? `Next step${nextStep ? `: ${x(nextStep.title)}` : ''}`
        : `Next: ${PART_LABELS[next.part] ?? next.part}${!stepId && nextStep ? ` (${x(nextStep.title)})` : ''}`
  }
  const showPath = !!data || hasSteps(path)

  return (
    <p className="actions forward">
      {showPath ? (
        <Link className="btn" to={pathUrl(examCode)}>Back to path</Link>
      ) : (
        loaded.status === 'ready' && <Link className="btn" to={`/exams/${enc(examCode)}`}>Back to the exam</Link>
      )}
      {tryIt && stepId && <Link className="btn" to={partUrl(examCode, stepId, 'tryIt')}>Try it (optional)</Link>}
      {next && <Link className="btn btn-primary" to={partUrl(examCode, next.stepId, next.part)}>{label}</Link>}
    </p>
  )
}

/// What the front door needs from a path: where Continue goes and how far along the user is.
export function pathFacts(code: string, path: PathData) {
  const done = path.stepsDone ?? path.steps.filter((s) => s.complete).length
  const started = path.steps.some((s) => s.parts.some((p) => p.status !== 'todo'))
  return {
    continueUrl: path.next ? partUrl(code, path.next.stepId, path.next.part) : pathUrl(code),
    stepsDone: done,
    stepsExpected: path.stepsExpected ?? 11,
    started,
  }
}
