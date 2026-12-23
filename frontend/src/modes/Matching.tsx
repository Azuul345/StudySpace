import { expanderFor } from '../glossary/expand'
import { useState } from 'react'
import { Mark, markClass, type MarkKind } from './Mark'
import { Submit } from './Submit'
import type { ModeProps } from './types'

type Pair = { left: string; right: string }
const byLeft = (value: unknown) => new Map(((value as { pairs?: Pair[] } | null)?.pairs ?? []).map((p) => [p.left, p.right]))

export function Matching({ question, onSubmit, disabled, result }: ModeProps) {
  const { lefts, rights } = question.pairs!
  const [choice, setChoice] = useState<Record<string, string>>({})
  const complete = lefts.every((l) => choice[l])

  const x = expanderFor(question.ref, !!result)
  const given = byLeft(result?.given)
  const right = byLeft(result?.correct)

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({ pairs: lefts.map((left) => ({ left, right: choice[left] })) })
      }}
    >
      <fieldset disabled={disabled}>
        <legend>{x(question.prompt)}</legend>
        {lefts.map((left) => {
          const pick = given.get(left)
          const mark: MarkKind | null = !result ? null : pick === undefined ? 'unanswered' : pick === right.get(left) ? 'right' : 'wrong'
          return (
            <div key={left} className={`option match-row${markClass(mark)}`}>
              <label>
                <span className="match-left">{x(left)}</span>
                {result ? (
                  // Plain text once graded: a closed select would cut long answers off.
                  <span className="match-pick">{pick && x(pick)}</span>
                ) : (
                  <select value={choice[left] ?? ''} onChange={(e) => setChoice({ ...choice, [left]: e.target.value })}>
                    <option value="" disabled>
                      Choose…
                    </option>
                    {rights.map((r) => (
                      <option key={r} value={r}>
                        {x(r)}
                      </option>
                    ))}
                  </select>
                )}
              </label>
              <Mark kind={mark} />
              {mark && mark !== 'right' && <p className="match-answer">Right match: {x(right.get(left) ?? '')}</p>}
            </div>
          )
        })}
      </fieldset>
      {!result && <Submit ready={complete} disabled={disabled} />}
    </form>
  )
}
