import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { createAttempt, getBank, getPath, getTopic } from '../api/client'
import type { Attempt, DecisionCardData } from '../api/client'
import { Async } from '../components/Async'
import { useLoad } from '../components/useLoad'
import { NextLinks } from '../path/PathNav'
import { Session } from '../session/Session'

interface StepCards {
  id: string
  title: string
  cards: DecisionCardData[]
}

/// Steps of this pack that hold at least one active bank question, with their decision cards.
async function loadWeakSteps(code: string): Promise<StepCards[]> {
  const [bank, path] = await Promise.all([getBank(code), getPath(code)])
  const weak = new Set(bank.categories.flatMap((c) => c.items.map((i) => i.topicId)))
  const steps = path.steps.filter((s) => s.topicIds.some((t) => weak.has(t)))
  return Promise.all(
    steps.map(async (s) => {
      const topics = await Promise.all(s.topicIds.map((id) => getTopic(id)))
      return { id: s.id, title: s.title, cards: topics.flatMap((t) => t.lesson?.decisionCards ?? []) }
    }),
  )
}

function Cards({ steps }: { steps: StepCards[] }) {
  return (
    <>
      {steps.map((step) => (
        <article key={step.id}>
          <h3>{step.title}</h3>
          {step.cards.length === 0 && <p className="muted">This step has no decision card yet.</p>}
          {step.cards.map((card, i) => (
            <section key={i}>
              <h4>{card.title}</h4>
              <ul>
                {card.chooseWhen.map((line, j) => (
                  <li key={j}>{line}</li>
                ))}
              </ul>
            </section>
          ))}
        </article>
      ))}
    </>
  )
}

/// Review weak spots: a normal practice session of this exam's active bank questions (4 in a row, once a day, graduates one),
/// framed by the decision cards of the steps they belong to.
export function WeakSpotsPage() {
  const { code = '' } = useParams()
  const state = useLoad(useCallback(() => loadWeakSteps(code), [code]))
  const [attempt, setAttempt] = useState<Attempt | null>(null)
  const [finished, setFinished] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const start = async () => {
    setError(null)
    try {
      setAttempt(await createAttempt({ form: 'bank', examCode: code }))
    } catch {
      setError('Could not start the review.')
    }
  }

  return (
    <section>
      <header className="page-head">
        <h1>Review weak spots</h1>
        <p className="lede"><Link to={`/exams/${encodeURIComponent(code)}/path`}>Back to path</Link></p>
      </header>
      <Async state={state}>
        {(steps) =>
          steps.length === 0 ? (
            <p>No weak spots right now. Questions you miss will show up here.</p>
          ) : (
            <>
              {!attempt && (
                <>
                  <h2>Before you start</h2>
                  <Cards steps={steps} />
                  {error && <p role="alert" className="error">{error}</p>}
                  <button type="button" onClick={start}>Review weak spots</button>
                </>
              )}
              {attempt && <Session key={attempt.attemptId} attempt={attempt} onFinished={() => setFinished(true)} after={finished ? <NextLinks examCode={code} /> : undefined} />}
              {finished && (
                <>
                  <h2>After the session</h2>
                  <Cards steps={steps} />
                </>
              )}
            </>
          )
        }
      </Async>
    </section>
  )
}
