import { expandAcronyms as x } from '../glossary/expand'
import { useState } from 'react'
import { Async } from '../components/Async'
import type { PartProps } from '../pages/PathPage'
import type { TryItData } from '../api/client'
import { useComplete, useStepLessons } from './useStepLessons'

function Checklist({ data }: { data: TryItData }) {
  const [ticked, setTicked] = useState<Set<number>>(new Set())
  const toggle = (i: number) =>
    setTicked((prev) => {
      const next = new Set(prev)
      if (!next.delete(i)) next.add(i)
      return next
    })
  return (
    <>
      <h3>{x(data.title)}</h3>
      <p className="muted">About {data.minutes} min</p>
      <ul className="checklist">
        {data.steps.map((step, i) => (
          <li key={i}>
            <label>
              <input type="checkbox" checked={ticked.has(i)} onChange={() => toggle(i)} /> {x(step)}
            </label>
          </li>
        ))}
      </ul>
    </>
  )
}

/// Part 8 (optional): a hands-on checklist. Ticks live in component state only; it never gates or scores anything.
export function TryIt({ examCode, stepId, onComplete }: PartProps) {
  const state = useStepLessons(examCode, stepId)
  const [error, done] = useComplete(() => onComplete(false))
  const [skipError, skip] = useComplete(() => onComplete(true))
  return (
    <article>
      <h2>Try it (optional)</h2>
      <Async state={state}>
        {(lessons) => {
          const items = lessons.flatMap((l) => (l.tryIt ? [l.tryIt] : []))
          return items.length === 0 ? <p>This step has no try it yet.</p> : items.map((t, i) => <Checklist key={i} data={t} />)
        }}
      </Async>
      {(error ?? skipError) && <p role="alert" className="error">{error ?? skipError}</p>}
      <div className="forward">
        <button type="button" onClick={skip}>Skip</button>
        <button type="button" onClick={done}>Done</button>
      </div>
    </article>
  )
}
