import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as client from '../api/client'
import { Review } from './Review'
import { Session } from './Session'

vi.mock('../api/client', async (orig) => ({
  ...(await orig<typeof client>()),
  submitAnswer: vi.fn(),
  finishAttempt: vi.fn(),
}))
afterEach(() => vi.clearAllMocks())

const base = { difficulty: 1, tags: [], topicId: 1, scenario: null, options: null, pairs: null, steps: null }
const multi: client.Question = {
  ...base, id: 1, type: 'multi', prompt: 'Pick two',
  options: [{ id: 'a', text: 'Alpha' }, { id: 'b', text: 'Beta' }, { id: 'c', text: 'Gamma' }, { id: 'd', text: 'Delta' }],
}
const truefalse: client.Question = { ...base, id: 2, type: 'truefalse', prompt: 'Sky is green' }
const why = 'The reason.\n"Beta" is wrong: beta why.\n"Delta" is wrong: delta why.'
const correct = { selected: ['a', 'c'] }
const row = (name: RegExp, type: 'checkbox' | 'radio' = 'checkbox') => screen.getByRole(type, { name }).closest('label')!
const outcome = (q: client.Question, extra: Partial<client.QuestionOutcome>): client.AttemptSummary => ({
  attemptId: 10, form: 'full', total: 1, answered: 1, correct: 0, percent: 0,
  results: [{ questionId: q.id, prompt: q.prompt, answered: true, isCorrect: false, given: null, explanation: '', correct: {}, ...extra }],
})
const attempt = (form: client.PracticeForm, q: client.Question): client.Attempt => ({
  attemptId: 10, form, startedAt: '2026-10-23T12:00:00Z', timeLimitSeconds: null, questions: [q, { ...q, id: 9 }],
})
const answerMulti = async (form: client.PracticeForm) => {
  vi.mocked(client.submitAnswer).mockResolvedValue({ questionId: 1, isCorrect: false, needsConfirmation: false, explanation: why, correct })
  render(<Session attempt={attempt(form, multi)} />)
  await userEvent.click(screen.getByRole('checkbox', { name: 'Alpha' }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Beta' }))
  await userEvent.click(screen.getByRole('button', { name: /submit answer/i }))
}

describe('marks on the options', () => {
  it('marks right picks, wrong picks and missed answers with text, and leaves the rest', async () => {
    await answerMulti('drill')
    await screen.findByRole('status')
    expect(row(/Alpha/)).toHaveClass('correct')
    expect(row(/Alpha/)).toHaveTextContent('Right answer')
    expect(row(/Beta/)).toHaveClass('wrong')
    expect(row(/Beta/)).toHaveTextContent('Your pick, wrong')
    expect(row(/Gamma/)).toHaveClass('correct')
    expect(row(/Gamma/)).toHaveTextContent('You missed this')
    expect(row(/Delta/)).not.toHaveClass('wrong', 'correct')
    expect(row(/Beta/).querySelector('[aria-hidden="true"]')).not.toBeNull()
    expect(screen.queryByRole('button', { name: /submit answer/i })).toBeNull()
  })

  it('explains the wrong picks first, then the correct answers and why, without repeating', async () => {
    await answerMulti('drill')
    const box = await screen.findByRole('status')
    const text = box.textContent!
    expect(text.indexOf('beta why.')).toBeGreaterThan(-1)
    expect(text.indexOf('beta why.')).toBeLessThan(text.indexOf('Alpha; Gamma'))
    expect(text.indexOf('Alpha; Gamma')).toBeLessThan(text.indexOf('The reason.'))
    expect(text).not.toContain('delta why.')
    expect(text).not.toContain('Your answer')
    expect(text.split('beta why.')).toHaveLength(2)
  })

  it('shows nothing before a timed exam is submitted', async () => {
    await answerMulti('full')
    await screen.findByText(/question 2 of 2/i)
    expect(document.querySelector('.mark, .correct, .wrong')).toBeNull()
    expect(screen.queryByText(/beta why/)).toBeNull()
  })

  it('marks true/false, including a false answer, and shows a plain explanation whole', async () => {
    vi.mocked(client.submitAnswer).mockResolvedValue({
      questionId: 2, isCorrect: false, needsConfirmation: false, explanation: 'This is false.\nWhat is true: it is blue.', correct: { value: false },
    })
    render(<Session attempt={attempt('drill', truefalse)} />)
    await userEvent.click(screen.getByRole('radio', { name: 'True' }))
    await userEvent.click(screen.getByRole('button', { name: /submit answer/i }))
    await screen.findByRole('status')
    expect(row(/True/, 'radio')).toHaveClass('wrong')
    expect(row(/False/, 'radio')).toHaveClass('correct')
    expect(row(/False/, 'radio')).toHaveTextContent('You missed this')
    expect(screen.getByText(/What is true: it is blue/)).toHaveTextContent('This is false.')
  })

  it('marks the options in the review list, without a submit button', () => {
    render(<Review summary={outcome(multi, { given: { selected: ['a', 'b'] }, correct, explanation: why })} questions={[multi]} />)
    expect(row(/Alpha/)).toHaveClass('correct')
    expect(row(/Beta/)).toHaveClass('wrong')
    expect(screen.getByRole('checkbox', { name: /Beta/ })).toBeChecked()
    expect(row(/Gamma/)).toHaveTextContent('You missed this')
    expect(screen.getAllByText('Pick two')).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /submit answer/i })).toBeNull()
  })

  it('marks the correct options of an unanswered question', () => {
    render(<Review summary={outcome(truefalse, { answered: false, isCorrect: null, correct: { value: false } })} questions={[truefalse]} />)
    expect(row(/False/, 'radio')).toHaveClass('correct')
    expect(row(/True/, 'radio')).not.toHaveClass('wrong')
  })
})

const matching: client.Question = { ...base, id: 3, type: 'matching', prompt: 'Match them', pairs: { lefts: ['One', 'Two'], rights: ['uno', 'dos'] } }
const pairs = [{ left: 'One', right: 'uno' }, { left: 'Two', right: 'dos' }]
const matchRow = (left: string) => screen.getByText(left, { selector: '.match-left' }).closest('.match-row')!

describe('matching rows', () => {
  it('turns each row green or red in the session, with the right answer under a red one', async () => {
    vi.mocked(client.submitAnswer).mockResolvedValue({ questionId: 3, isCorrect: false, needsConfirmation: false, explanation: 'One: uno.\nTwo: dos.', correct: { pairs } })
    render(<Session attempt={attempt('drill', matching)} />)
    const [one, two] = screen.getAllByRole('combobox')
    await userEvent.selectOptions(one, 'uno')
    await userEvent.selectOptions(two, 'uno')
    await userEvent.click(screen.getByRole('button', { name: /submit answer/i }))
    const box = await screen.findByRole('status')
    expect(matchRow('One')).toHaveClass('correct')
    expect(matchRow('One')).toHaveTextContent('Right answer')
    expect(matchRow('One')).not.toHaveTextContent('Right match:')
    expect(matchRow('Two')).toHaveClass('wrong')
    expect(matchRow('Two')).toHaveTextContent('Your pick, wrong')
    expect(matchRow('Two')).toHaveTextContent('Right match: dos')
    expect(box).not.toHaveTextContent('→')
    expect(screen.queryByRole('button', { name: /submit answer/i })).toBeNull()
  })

  it('shows the picks and marks in the review list, also when unanswered', () => {
    const given = { pairs: [{ left: 'One', right: 'dos' }, { left: 'Two', right: 'dos' }] }
    const { unmount } = render(<Review summary={outcome(matching, { given, correct: { pairs } })} questions={[matching]} />)
    expect(matchRow('One')).toHaveClass('wrong')
    expect(matchRow('One')).toHaveTextContent('Right match: uno')
    expect(matchRow('Two')).toHaveClass('correct')
    expect(matchRow('One').querySelector('.match-pick')).toHaveTextContent('dos')
    expect(screen.getAllByText('Match them')).toHaveLength(1)
    unmount()
    render(<Review summary={outcome(matching, { answered: false, isCorrect: null, correct: { pairs } })} questions={[matching]} />)
    expect(matchRow('One')).toHaveTextContent('Not answered')
    expect(matchRow('One')).toHaveTextContent('Right match: uno')
  })
})
