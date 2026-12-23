import { expandAcronyms as x } from '../glossary/expand'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { NameIt, type Card } from '../modes/NameIt'

/// Practice one module's services outside the path: same cards and scheduling, no path progress or locks.
/// Ends with a score and the missed services, which can be drilled on their own.
export function ServicesPage() {
  const { code = '', stepId = '' } = useParams()
  const [round, setRound] = useState<{ n: number; only?: number[] }>({ n: 0 })
  const [result, setResult] = useState<{ missed: Card[]; total: number } | null>(null)
  const again = (only?: number[]) => {
    setRound({ n: round.n + 1, only })
    setResult(null)
  }
  const right = result ? result.total - result.missed.length : 0
  return (
    <section>
      <p><Link to={`/exams/${encodeURIComponent(code)}`}>Back to {code}</Link></p>
      {result ? (
        <article>
          <h2>Services</h2>
          <p role="status" className="score">{`${right} of ${result.total} right (${Math.round((100 * right) / result.total)}%)`}</p>
          {result.missed.length > 0 && (
            <>
              <h3>Study these</h3>
              <dl className="study-list">
                {result.missed.map((c) => (
                  <div key={c.id}>
                    <dt>{x(c.term)}</dt>
                    <dd>{x(c.definition)}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          <div className="forward">
            {result.missed.length > 0 && (
              <button type="button" onClick={() => again(result.missed.map((c) => c.id))}>Practice the {result.missed.length} you missed</button>
            )}{' '}
            <button type="button" onClick={() => again()}>Practice all again</button>
          </div>
        </article>
      ) : (
        <NameIt
          key={`${stepId}/${round.n}`}
          examCode={code}
          stepId={stepId}
          part="services"
          only={round.only}
          onComplete={async () => {}}
          onScore={(missed, total) => setResult({ missed, total })}
        />
      )}
    </section>
  )
}
