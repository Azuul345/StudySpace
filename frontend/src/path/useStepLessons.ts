import { useCallback, useState } from 'react'
import { ApiError, getPath, getTopic, type Lesson } from '../api/client'
import { useLoad } from '../components/useLoad'

/// Lessons of the topics in one path step.
export function useStepLessons(examCode: string, stepId: string) {
  const load = useCallback(async (): Promise<Lesson[]> => {
    const step = (await getPath(examCode)).steps.find((s) => s.id === stepId)
    const topics = await Promise.all((step?.topicIds ?? []).map((id) => getTopic(id)))
    return topics.flatMap((t) => (t.lesson ? [t.lesson] : []))
  }, [examCode, stepId])
  return useLoad(load)
}

/// Runs a completion call and keeps its error message for display.
export function useComplete(run: () => Promise<void>) {
  const [error, setError] = useState<string | null>(null)
  const go = async () => {
    setError(null)
    try {
      await run()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.')
    }
  }
  return [error, go] as const
}
