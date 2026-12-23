import { expandAcronyms as x } from '../glossary/expand'
import { useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getExam, type PathStep } from '../api/client'
import { Async } from '../components/Async'
import { useLoad } from '../components/useLoad'
import { pathFacts, pathUrl, usePath } from '../path/PathNav'

const hasServices = (s: PathStep) => s.parts.some((p) => p.part === 'services')
const plural = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`

export function ExamPage() {
  const { code = '' } = useParams()
  const exam = useLoad(useCallback(() => getExam(code), [code]))
  const pathState = usePath(code)
  const path = pathState.status === 'ready' && pathState.data && pathState.data.steps.length > 0 ? pathState.data : null
  const facts = path ? pathFacts(code, path) : null
  return (
    <section>
      <Async state={exam}>
        {(e) => {
          const c = encodeURIComponent(e.code)
          if (pathState.status === 'loading') return <p aria-busy="true">Loading…</p>
          const generic = (
            <nav aria-label="Practice" className="actions">
              <Link className="btn btn-primary" to={`/practice?form=full&examCode=${c}`}>Start timed exam (65 questions, 130 min)</Link>
              <Link className="btn" to={`/practice?form=daily&examCode=${c}`}>Daily drill</Link>
              <Link className="btn" to={`/practice?form=bank&examCode=${c}`}>Wrong-answer review</Link>
              <Link className="btn" to={`/exams/${c}/flashcards`}>Flashcards</Link>
              <Link className="btn" to={`/exams/${c}/progress`}>Progress</Link>
              <Link className="btn" to={`/exams/${c}/bank`}>Wrong-answer bank</Link>
              <Link className="btn" to={`/exams/${c}/needs-checking`}>Needs checking</Link>
            </nav>
          )
          const lessons = e.domains.map((d) => (
            <article className="card domain" key={d.id}>
              <div className="domain-head">
                <h2>{x(d.name)}</h2>
                <span className="pill">{d.weightPercent}% of exam</span>
              </div>
              <div className="weight" aria-hidden="true">
                <span style={{ width: `${d.weightPercent}%` }} />
              </div>
              <ul className="topics">
                {d.topics.map((t) => (
                  <li className="topic" key={t.id}>
                    <Link className="topic-main" to={`/topics/${t.id}`}>
                      <span className="topic-name">{x(t.name)}</span>
                      <span className="topic-hint">Read the lesson</span>
                    </Link>
                    {t.questionCount > 0 ? (
                      <Link
                        className="btn btn-sm"
                        aria-label={`Practice ${x(t.name)} (${plural(t.questionCount)})`}
                        to={`/practice?form=drill&examCode=${c}&topicId=${t.id}`}
                      >
                        Practice · {plural(t.questionCount)}
                      </Link>
                    ) : (
                      <span className="muted">No questions yet</span>
                    )}
                  </li>
                ))}
              </ul>
              <div>
                <Link className="btn btn-sm btn-ghost" to={`/practice?form=drill&examCode=${c}&domainId=${d.id}`}>Drill {x(d.name)}</Link>
              </div>
            </article>
          ))
          if (path && facts) {
            return (
              <>
                <header className="page-head">
                  <h1>{e.code}</h1>
                  <p className="lede">{x(e.name)}</p>
                </header>
                <div className="card cta">
                  <p><strong>{facts.stepsDone} of {facts.stepsExpected} steps done</strong></p>
                  <Link className="btn btn-primary" to={facts.continueUrl}>
                    {facts.started ? 'Continue your path' : 'Start the guided path'}
                  </Link>
                </div>
                <div className="section-head">
                  <h2>The path</h2>
                  <p className="muted">Each step is done in parts, in order.</p>
                </div>
                <ol className="path-steps">
                  {path.steps.map((s) => (
                    <li key={s.id}>
                      <Link to={pathUrl(e.code)}>{x(s.title)}</Link> <span className="pill">{s.percent}%</span>
                    </li>
                  ))}
                </ol>
                <nav aria-label="Progress" className="actions">
                  <Link className="btn" to={`/exams/${c}/weak-spots`}>Review weak spots</Link>
                  <Link className="btn" to={`/exams/${c}/progress`}>Progress</Link>
                </nav>
                <details>
                  <summary>Other practice</summary>
                  {generic}
                  {path.steps.some(hasServices) && (
                    <div className="services-by-module">
                      <h2>Services by module</h2>
                      <nav aria-label="Services by module" className="actions">
                        {path.steps.map((s, i) =>
                          hasServices(s) ? (
                            <Link className="btn" key={s.id} to={`/exams/${c}/services/${encodeURIComponent(s.id)}`}>{`${i + 1}. ${x(s.title)}`}</Link>
                          ) : null,
                        )}
                      </nav>
                    </div>
                  )}
                  {lessons}
                </details>
              </>
            )
          }
          return (
            <>
              <header className="page-head">
                <h1>{e.code}</h1>
                <p className="lede">{x(e.name)}</p>
              </header>
              {generic}
              <div className="section-head">
                <h2>Lessons and practice</h2>
                <p className="muted">Open a topic to read its lesson. Use Practice to answer questions on that topic.</p>
              </div>
              {lessons}
            </>
          )
        }}
      </Async>
    </section>
  )
}
