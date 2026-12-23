import { expanderFor } from '../glossary/expand'
import { useState } from 'react'
import { Mark, markClass, markOf } from './Mark'
import { Submit } from './Submit'
import type { ModeProps } from './types'

/// Shared by multiple choice (one pick, radios) and multi-response / scenario (many picks, checkboxes).
export function OptionList({ question, onSubmit, disabled, result, many }: ModeProps & { many: boolean }) {
  const [selected, setSelected] = useState<string[]>([])
  const toggle = (id: string) =>
    setSelected((current) => (many ? (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]) : [id]))

  // In the Review list nothing was picked in this component, so the picks come from the graded answer.
  const picked = result ? ((result.given as { selected?: string[] } | null)?.selected ?? []) : selected
  const right = (result?.correct as { selected?: string[] } | undefined)?.selected ?? []

  const { scenario } = question
  const x = expanderFor(question.ref, !!result)
  // The scenario sits in its own box; the question under it must not repeat it.
  const prompt = scenario && question.prompt.includes(scenario.text) ? question.prompt.replace(scenario.text, '').trim() : question.prompt

  return (
    <>
      {scenario && <blockquote className="scenario">{x(scenario.text)}</blockquote>}
      <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({ selected: question.options!.map((o) => o.id).filter((id) => selected.includes(id)) })
      }}
    >
      <fieldset disabled={disabled}>
        <legend>{x(prompt)}</legend>
        {many && <p className="hint">Select all that apply.</p>}
        {question.options!.map((o) => {
          const mark = result ? markOf(picked.includes(o.id), right.includes(o.id)) : null
          return (
            <label key={o.id} className={`option${markClass(mark)}`}>
              <input
                type={many ? 'checkbox' : 'radio'}
                name={`q${question.id}`}
                checked={picked.includes(o.id)}
                onChange={() => toggle(o.id)}
              />
              <span>{x(o.text)}</span>
              <Mark kind={mark} />
            </label>
          )
        })}
      </fieldset>
      {!result && <Submit ready={selected.length > 0} disabled={disabled} />}
      </form>
    </>
  )
}
