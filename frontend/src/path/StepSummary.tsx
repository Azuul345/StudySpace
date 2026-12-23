import { expandAcronyms as x } from '../glossary/expand'
import { useCallback, useState } from 'react'
import { ApiError, getPath, getTopic, type Lesson, type TopicDetail } from '../api/client'
import { Async } from '../components/Async'
import { Markdown } from '../components/Markdown'
import { Mnemonic } from '../components/Mnemonic'
import { ModeSwitch } from '../components/ModeSwitch'
import { useStudyMode } from '../components/studyMode'
import { useLoad } from '../components/useLoad'
import { Diagram } from '../diagrams/Diagram'
import { diagramRegistry } from '../diagrams/registry'
import type { PartProps } from '../pages/PathPage'

const LABELS = { professional: 'Professional:', simple: 'Simple:', mnemonic: 'Mnemonic:' } as const

/// The step 1 pack keeps Simple and Mnemonic as labelled paragraphs inside the summary.
/// Real schema fields win; unlabelled summaries stay whole.
export function splitSummary(lesson: Pick<Lesson, 'summary' | 'simpleSummary' | 'mnemonic'>) {
  const found: Record<keyof typeof LABELS, string[]> = { professional: [], simple: [], mnemonic: [] }
  const rest: string[] = []
  for (const paragraph of lesson.summary.split(/\n\s*\n/)) {
    const key = (Object.keys(LABELS) as (keyof typeof LABELS)[]).find((k) => paragraph.startsWith(LABELS[k]))
    if (key) found[key].push(paragraph.slice(LABELS[key].length).trim())
    else rest.push(paragraph)
  }
  const join = (parts: string[]) => (parts.length ? parts.join('\n\n') : null)
  return {
    professional: join([...found.professional, ...rest]) ?? lesson.summary,
    simple: lesson.simpleSummary || join(found.simple),
    mnemonic: lesson.mnemonic || join(found.mnemonic),
  }
}

function TopicSummary({ topic }: { topic: TopicDetail }) {
  const [mode, setMode] = useStudyMode()
  const lesson = topic.lesson
  if (!lesson) return null
  const text = splitSummary(lesson)
  const diagrams = (lesson.diagrams ?? []).flatMap((id) => (diagramRegistry[id] ? [{ id, def: diagramRegistry[id] }] : []))
  const triggers = lesson.triggerWords ?? []
  return (
    <div className="lesson">
      <h2>{x(topic.name)}</h2>
      {text.simple && <ModeSwitch mode={mode} onChange={setMode} />}
      <Markdown source={mode === 'simple' && text.simple ? text.simple : text.professional} />
      <Mnemonic text={text.mnemonic} />
      {diagrams.map(({ id, def }) => (
        <Diagram key={id} def={def} />
      ))}
      {lesson.story && (
        <>
          <h3>Running example</h3>
          <Markdown source={lesson.story} />
        </>
      )}
      {triggers.length > 0 && (
        <>
          <h3>Trigger words</h3>
          <ul className="trigger-words">
            {triggers.map((w) => (
              <li key={w} className="pill">{x(w)}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/// Part 1 of a step: the lesson summary for the step's topics, then "Done".
export function StepSummary({ examCode, stepId, onComplete }: PartProps) {
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => {
    const step = (await getPath(examCode)).steps.find((s) => s.id === stepId)
    const topics = await Promise.all((step?.topicIds ?? []).map((id) => getTopic(id)))
    return topics.filter((t) => t.lesson)
  }, [examCode, stepId])
  const state = useLoad(load)

  const done = async () => {
    setError(null)
    try {
      await onComplete(false)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.')
    }
  }

  return (
    <article>
      <h2>Summary</h2>
      <Async state={state}>
        {(topics) =>
          topics.length === 0 ? <p>This step has no summary yet.</p> : topics.map((t) => <TopicSummary key={t.id} topic={t} />)
        }
      </Async>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="forward">
        <button type="button" onClick={done}>Done</button>
      </div>
    </article>
  )
}
