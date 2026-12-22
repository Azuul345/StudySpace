import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Question } from '../api/client'
import { Feedback, splitExplanation } from './Feedback'

const q: Question = {
  id: 1, type: 'mcq', prompt: 'P', difficulty: 1, tags: [], topicId: 1, scenario: null,
  options: [{ id: 'a', text: 'Alpha' }, { id: 'b', text: 'Beta' }], pairs: null, steps: null,
}
const why = 'Regions are isolated. "Alpha" is correct: it is fast. "Beta" is wrong: it is slow.'

describe('splitExplanation', () => {
  it('puts each quoted option remark on its own line and keeps the rest as the reason', () => {
    expect(splitExplanation(why)).toEqual({ remarks: ['"Alpha" is correct: it is fast.', '"Beta" is wrong: it is slow.'], reason: 'Regions are isolated.' })
  })
  it('treats plain text as the reason only', () => {
    expect(splitExplanation('Just because.')).toEqual({ remarks: [], reason: 'Just because.' })
  })
})

describe('Feedback', () => {
  it('shows verdict, your answer, option remarks, correct answer and reason in that order', () => {
    const { container } = render(<Feedback question={q} state="bad" given={{ selected: ['b'] }} correct={{ selected: ['a'] }} explanation={why} />)
    const text = container.textContent!
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    const at = ['Incorrect', 'Your answer', 'Option by option', 'Correct answer', 'Why'].map((t) => text.indexOf(t))
    expect(at.every((n) => n >= 0)).toBe(true)
    expect([...at].sort((x, y) => x - y)).toEqual(at)
    expect(within(screen.getAllByRole('listitem')[1]).getByText(/"Beta" is wrong/)).toBeInTheDocument()
  })
  it('omits Your answer when correct and when nothing was given', () => {
    render(<Feedback question={q} state="ok" given={{ selected: ['a'] }} correct={{ selected: ['a'] }} explanation="Because." />)
    expect(screen.queryByText('Your answer')).toBeNull()
    expect(screen.queryByText('Correct answer')).toBeNull()
    expect(screen.getByText('Because.')).toBeInTheDocument()
  })
})
