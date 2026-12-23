import { expandAcronyms as x } from '../glossary/expand'
import { useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getBank } from '../api/client'
import { Async } from '../components/Async'
import { useLoad } from '../components/useLoad'
import { BackToPath } from '../path/PathNav'

// Mirrors the server's graduation rule (REQ-BANK-001).
const STREAK_TO_MASTER = 4

export function BankPage() {
  const { code = '' } = useParams()
  const bank = useLoad(useCallback(() => getBank(code), [code]))
  return (
    <section>
      <h1>Wrong-answer bank</h1>
      <BackToPath code={code} />
      <Async state={bank}>
        {(b) =>
          b.total === 0 ? (
            <p>Nothing to review. Questions you get wrong will show up here.</p>
          ) : (
            <>
              <p className="muted">A question leaves the bank after {STREAK_TO_MASTER} correct answers in a row, counted at most once a day.</p>
              <p>
                {b.total} {b.total === 1 ? 'question' : 'questions'} to review
              </p>
              <Link to={`/practice?form=bank&examCode=${encodeURIComponent(code)}`}>Review these</Link>
              {b.categories.map((c) => (
                <article key={c.domainId}>
                  <h2>{x(c.domainName)}</h2>
                  <ul>
                    {c.items.map((i) => (
                      <li key={i.questionId}>
                        <p>{x(i.prompt)}</p>
                        <small>
                          {x(i.topicName)} · {i.consecutiveCorrect} of {STREAK_TO_MASTER} correct in a row
                          {i.countedToday && ' · today already counted'}
                        </small>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </>
          )
        }
      </Async>
    </section>
  )
}
