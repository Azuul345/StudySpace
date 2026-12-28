import { useCallback, useRef } from 'react'
import { ApiError, createAttempt, getAttempt, type Attempt } from '../api/client'
import { useLoad } from './useLoad'

/// Continues the unfinished attempt this browser started for a step part, or starts a new one.
/// Only the attempt id is kept here; the questions and answers come from the server.
async function resumeOrCreate(examCode: string, stepId: string, part: string): Promise<Attempt> {
  const store = `studyspace.attempt.${examCode}/${stepId}/${part}`
  let saved = 0
  try {
    saved = Number(localStorage.getItem(store))
  } catch {
    // Storage is unavailable: every visit starts a new attempt.
  }
  if (saved) {
    try {
      const attempt = await getAttempt(saved)
      if (!attempt.finishedAt) return attempt
    } catch (e) {
      // Gone (for example a fresh database): start over. Anything else is shown to the user.
      if (!(e instanceof ApiError && e.status === 404)) throw e
    }
  }
  const attempt = await createAttempt({ examCode, form: 'path', stepId, part })
  try {
    localStorage.setItem(store, String(attempt.attemptId))
  } catch {
    // See above.
  }
  return attempt
}

/// `round` changes to ask for another attempt after finishing one.
export function useResumableAttempt(examCode: string, stepId: string, part: string, round = 0) {
  // StrictMode runs effects twice in dev; share the in-flight request so only one attempt is created.
  // It is dropped once settled, so a later remount reads the saved answers again.
  const inFlight = useRef<{ key: string; promise: Promise<Attempt> } | null>(null)
  const key = `${examCode}/${stepId}/${part}/${round}`
  const load = useCallback(() => {
    if (inFlight.current?.key === key) return inFlight.current.promise
    const promise = resumeOrCreate(examCode, stepId, part).finally(() => {
      inFlight.current = null
    })
    inFlight.current = { key, promise }
    return promise
  }, [key, examCode, stepId, part])
  return useLoad(load)
}
