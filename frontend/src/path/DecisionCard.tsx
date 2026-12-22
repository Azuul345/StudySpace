import { Async } from '../components/Async'
import type { PartProps } from '../pages/PathPage'
import { useComplete, useStepLessons } from './useStepLessons'

/// Part 6 of a step: "Choose X when…" lines from the step's decision cards, then "Done". Plain text only.
export function DecisionCard({ examCode, stepId, onComplete }: PartProps) {
  const state = useStepLessons(examCode, stepId)
  const [error, done] = useComplete(() => onComplete(false))
  return (
    <article>
      <h2>Decision card</h2>
      <Async state={state}>
        {(lessons) => {
          const cards = lessons.flatMap((l) => l.decisionCards ?? [])
          return cards.length === 0 ? (
            <p>This step has no decision card yet.</p>
          ) : (
            cards.map((card, i) => (
              <section key={i}>
                <h3>{card.title}</h3>
                <ul>
                  {card.chooseWhen.map((line, j) => (
                    <li key={j}>{line}</li>
                  ))}
                </ul>
              </section>
            ))
          )
        }}
      </Async>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="forward">
        <button type="button" onClick={done}>Done</button>
      </div>
    </article>
  )
}
