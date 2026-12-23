import { expandAcronyms as x } from '../glossary/expand'
import { Link } from 'react-router-dom'
import { getExams } from '../api/client'
import { Async } from '../components/Async'
import { useLoad } from '../components/useLoad'
import { pathFacts, pathUrl, usePath } from '../path/PathNav'

function ExamCard({ code, name, version }: { code: string; name: string; version: string }) {
  const state = usePath(code)
  const path = state.status === 'ready' && state.data && state.data.steps.length > 0 ? state.data : null
  const examUrl = `/exams/${encodeURIComponent(code)}`
  if (!path) {
    return (
      <Link className="card exam-card" to={examUrl}>
        <h2>
          {code} <span className="pill">v{version}</span>
        </h2>
        <span className="muted">{x(name)}</span>
      </Link>
    )
  }
  const facts = pathFacts(code, path)
  return (
    <div className="card exam-card">
      <h2>
        {code} <span className="pill">v{version}</span>
      </h2>
      <span className="muted">{x(name)}</span>
      <p>{facts.stepsDone} of {facts.stepsExpected} steps done</p>
      <p className="actions">
        <Link className="btn btn-primary" to={facts.continueUrl}>Continue your path</Link>
      </p>
      <p className="actions">
        <Link className="btn btn-sm btn-ghost" to={pathUrl(code)}>See all steps</Link>{' '}
        <Link className="btn btn-sm btn-ghost" to={examUrl}>Other practice</Link>
      </p>
    </div>
  )
}

export function Dashboard() {
  const exams = useLoad(getExams)
  return (
    <section>
      <header className="page-head">
        <h1>Dashboard</h1>
        <p className="lede">Pick an exam to read lessons and practice.</p>
      </header>
      <Async state={exams}>
        {(list) =>
          list.length === 0 ? (
            <p>No exams yet. Import a content pack with the import tool.</p>
          ) : (
            <ul className="cards">
              {list.map((e) => (
                <li key={e.code}>
                  <ExamCard code={e.code} name={e.name} version={e.version} />
                </li>
              ))}
            </ul>
          )
        }
      </Async>
    </section>
  )
}
