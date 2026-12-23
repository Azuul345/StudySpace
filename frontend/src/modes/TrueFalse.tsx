import { expandAcronyms as x } from '../glossary/expand'
import { useState } from 'react'
import { Mark, markClass, markOf } from './Mark'
import { Submit } from './Submit'
import type { ModeProps } from './types'

export function TrueFalse({ question, onSubmit, disabled, result }: ModeProps) {
  const [value, setValue] = useState<boolean | null>(null)
  const picked = result ? (result.given as { value?: boolean } | null)?.value : value
  const right = (result?.correct as { value?: boolean } | undefined)?.value
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (value !== null) onSubmit({ value })
      }}
    >
      <fieldset disabled={disabled}>
        <legend>{x(question.prompt)}</legend>
        {[true, false].map((v) => {
          const mark = result ? markOf(picked === v, right === v) : null
          return (
            <label key={String(v)} className={`option${markClass(mark)}`}>
              <input type="radio" name={`q${question.id}`} checked={picked === v} onChange={() => setValue(v)} />
              <span>{v ? 'True' : 'False'}</span>
              <Mark kind={mark} />
            </label>
          )
        })}
      </fieldset>
      {!result && <Submit ready={value !== null} disabled={disabled} />}
    </form>
  )
}
