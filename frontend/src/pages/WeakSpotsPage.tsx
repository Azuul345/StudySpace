import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { createAttempt, getBank, getPath, getTopic } from '../api/client'
import type { Attempt, BankGroup, CreateAttempt, DecisionCardData } from '../api/client'
import { Async } from '../components/Async'
import { useLoad } from '../components/useLoad'
import { NextLinks } from '../path/PathNav'
import { Session } from '../session/Session'
import { PART_LABELS } from './PathPage'

interface StepCards {
  id: string
  title: string
  cards: DecisionCardData[]
}

interface WeakSpots {
  total: number
  countedToday: number
  groups: BankGroup[]
  steps: StepCards[]
}

/// The active bank questions in groups, and the decision cards of the steps that hold at least one.
async function loadWeakSpots(code: string): Promise<WeakSpots> {
  const [bank, path] = await Promise.all([getBank(code), getPath(code)])
  const weak = new Set(bank.categories.flatMap((c) => c.items.map((i) => i.topicId)))
  const steps = await Promise.all(
    path.steps
      .filter((s) => s.topicIds.some((t) => weak.has(t)))
      .map(async (s) => {
        const topics = await Promise.all(s.topicIds.map((id) => getTopic(id)))
        return { id: s.id, title: s.title, cards: topics.flatMap((t) => t.lesson?.decisionCards ?? []) }
      }),
  )
  const countedToday = bank.categories.flatMap((c) => c.items).filter((i) => i.countedToday).length
  return { total: bank.total, countedToday, groups: bank.groups, steps }
}

/// "Review all", and for exams with a path one button per step and per section.
function Chooser({ total, groups, onPick }: { total: number; groups: BankGroup[]; onPick: (only?: Pick<CreateAttempt, 'stepId' | 'part'>) => void }) {
  const hasSteps = groups.some((g) => g.stepId !== '')
  return (
    <>
      <h2>What to review</h2>
      <p>
        <button type="button" className="btn-primary" onClick={() => onPick()}>Review all ({total})</button>
      </p>
      {hasSteps &&
        groups.map((g) => (
          <article key={g.stepId}>
            <h3>{g.title} · {g.count}</h3>
            <p className="actions">
              <button type="button" onClick={() => onPick({ stepId: g.stepId })}>
                Review {g.title} ({g.count})
              </button>
              {g.sections.map((s) => {
                const label = PART_LABELS[s.part] ?? 'Other questions'
                return (
                  <button key={s.part} type="button" className="btn-sm" aria-label={`Review ${g.title}: ${label} (${s.count})`} onClick={() => onPick({ stepId: g.stepId, part: s.part })}>
                    {label} ({s.count})
                  </button>
                )
              })}
            </p>
          </article>
        ))}
    </>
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
  const [round, setRound] = useState(0) // a new round starts over and reloads the counts
  return <WeakSpotsRound key={`${code}/${round}`} code={code} onChooseAgain={() => setRound(round + 1)} />
}

function WeakSpotsRound({ code, onChooseAgain }: { code: string; onChooseAgain: () => void }) {
  const state = useLoad(useCallback(() => loadWeakSpots(code), [code]))
  const [attempt, setAttempt] = useState<Attempt | null>(null)
  const [finished, setFinished] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const start = async (only?: Pick<CreateAttempt, 'stepId' | 'part'>) => {
    setError(null)
    try {
      setAttempt(await createAttempt({ form: 'bank', examCode: code, ...only }))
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
        {({ total, countedToday, groups, steps }) =>
          total === 0 && !attempt ? (
            <p>No weak spots right now. Questions you miss will show up here.</p>
          ) : (
            <>
              {!attempt && (
                <>
                  {steps.length > 0 && <h2>Before you start</h2>}
                  <Cards steps={steps} />
                  {countedToday > 0 && (
                    <p className="muted">{countedToday} of {total} questions: today already counted. Another correct answer today adds nothing.</p>
                  )}
                  {error && <p role="alert" className="error">{error}</p>}
                  <Chooser total={total} groups={groups} onPick={(only) => void start(only)} />
                </>
              )}
              {attempt && <Session key={attempt.attemptId} attempt={attempt} onFinished={() => setFinished(true)} after={finished ? <NextLinks examCode={code} /> : undefined} />}
              {finished && (
                <>
                  <p>
                    <button type="button" onClick={onChooseAgain}>Choose what to review</button>
                  </p>
                  {steps.length > 0 && <h2>After the session</h2>}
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
