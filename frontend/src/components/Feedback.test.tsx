import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Question } from '../api/client'
import { Feedback, splitExplanation } from './Feedback'

const q: Question = {
  id: 1, type: 'mcq', prompt: 'P', difficulty: 1, tags: [], topicId: 1, scenario: null,
  options: [{ id: 'a', text: 'Alpha' }, { id: 'b', text: 'Beta' }], pairs: null, steps: null,
}
const why = 'Regions are isolated.\n"Beta" is wrong: it is slow.'

describe('splitExplanation', () => {
  it('splits the reason from one remark per quoted option', () => {
    expect(splitExplanation(q, why)).toEqual({ reason: 'Regions are isolated.', remarks: { b: '"Beta" is wrong: it is slow.' } })
  })
  it('gives up on any other shape', () => {
    expect(splitExplanation(q, 'Just because.')).toBeNull()
    expect(splitExplanation(q, 'Why. "Beta" is wrong: inline.')).toBeNull()
    expect(splitExplanation(q, 'Why.\n"Nobody" is wrong: unknown.')).toBeNull()
    expect(splitExplanation(q, `${why}\nAnd one more line.`)).toBeNull()
  })
})

describe('Feedback', () => {
  it('shows verdict, the wrong pick, the correct answer and the reason in that order', () => {
    const { container } = render(<Feedback question={q} state="bad" given={{ selected: ['b'] }} correct={{ selected: ['a'] }} explanation={why} />)
    const text = container.textContent!
    const at = ['Incorrect', '"Beta" is wrong', 'Correct answer', 'Regions are isolated.'].map((t) => text.indexOf(t))
    expect(at.every((n) => n >= 0)).toBe(true)
    expect([...at].sort((x, y) => x - y)).toEqual(at)
  })
  it('shows the whole explanation when a wrong pick has no remark', () => {
    const three = { ...q, options: [...q.options!, { id: 'c', text: 'Gamma' }] }
    render(<Feedback question={three} state="bad" given={{ selected: ['c'] }} correct={{ selected: ['a'] }} explanation={why} />)
    expect(screen.getByText(/it is slow/)).toHaveTextContent('Regions are isolated.')
  })
  it('keeps Your answer for questions without options', () => {
    render(<Feedback question={{ ...q, type: 'typed', options: null }} state="bad" given={{ text: 'mine' }} correct={{ keywords: [['s3']] }} explanation="Because." />)
    expect(screen.getByText('Your answer')).toBeInTheDocument()
    expect(screen.getByText('mine')).toBeInTheDocument()
  })
  it('shows no comparison when correct', () => {
    render(<Feedback question={q} state="ok" given={{ selected: ['a'] }} correct={{ selected: ['a'] }} explanation="Because." />)
    expect(screen.queryByText('Correct answer')).toBeNull()
    expect(screen.getByText('Because.')).toBeInTheDocument()
  })
})
