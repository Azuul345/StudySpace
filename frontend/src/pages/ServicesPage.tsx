import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { NameIt } from '../modes/NameIt'

/// Practice one module's services outside the path: same cards and scheduling, no path progress or locks.
export function ServicesPage() {
  const { code = '', stepId = '' } = useParams()
  const [round, setRound] = useState(0)
  const [done, setDone] = useState(false)
  return (
    <section>
      <p><Link to={`/exams/${encodeURIComponent(code)}`}>Back to {code}</Link></p>
      {done ? (
        <article>
          <h2>Services</h2>
          <p role="status">You have been through every card.</p>
          <div className="forward">
            <button type="button" onClick={() => { setRound(round + 1); setDone(false) }}>Practice again</button>
          </div>
        </article>
      ) : (
        <NameIt key={`${stepId}/${round}`} examCode={code} stepId={stepId} part="services" onComplete={async () => setDone(true)} />
      )}
    </section>
  )
}
