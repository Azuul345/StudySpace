import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as client from '../api/client'
import { Review } from './Review'
import { Session } from './Session'

vi.mock('../api/client', async (orig) => ({
  ...(await orig<typeof client>()),
  submitAnswer: vi.fn(),
  finishAttempt: vi.fn(),
  overrideTyped: vi.fn(),
}))

const mcq = (extra: Partial<client.Question> = {}): client.Question => ({
  id: 1, type: 'mcq', prompt: 'Pro prompt', difficulty: 1, tags: [], topicId: 1,
  scenario: null, options: [{ id: 'a', text: 'Alpha' }, { id: 'b', text: 'Beta' }], pairs: null, steps: null, ...extra,
})
const attempt = (q: client.Question): client.Attempt => ({
  attemptId: 10, form: 'drill', startedAt: '2026-10-23T12:00:00Z', timeLimitSeconds: null, questions: [q],
})
const answerIt = async () => {
  await userEvent.click(screen.getByRole('radio', { name: 'Alpha' }))
  await userEvent.click(screen.getByRole('button', { name: /submit answer/i }))
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(client.submitAnswer).mockResolvedValue({
    questionId: 1, isCorrect: false, needsConfirmation: false, explanation: 'Pro why.', simpleExplanation: 'Easy why.',
    correct: { selected: ['b'] },
  })
})
afterEach(() => vi.clearAllMocks())

describe('Professional/Simple switch on a question', () => {
  it('is hidden when the question has no simple text', () => {
    render(<Session attempt={attempt(mcq())} />)
    expect(screen.queryByRole('button', { name: 'Simple' })).toBeNull()
  })

  it('shows the simple prompt and, after answering, the simple explanation', async () => {
    render(<Session attempt={attempt(mcq({ simplePrompt: 'Easy prompt' }))} />)
    await userEvent.click(screen.getByRole('button', { name: 'Simple' }))
    expect(screen.getByText('Easy prompt')).toBeInTheDocument()
    expect(screen.queryByText('Pro prompt')).toBeNull()
    await answerIt()
    expect(await screen.findByText('Easy why.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Professional' }))
    expect(screen.getByText('Pro prompt')).toBeInTheDocument()
    expect(screen.getByText('Pro why.')).toBeInTheDocument()
  })
})

describe('feedback after answering', () => {
  it('shows an icon and the word Incorrect, then Your answer apart from Correct answer', async () => {
    render(<Session attempt={attempt(mcq())} />)
    await answerIt()
    const box = await screen.findByRole('status')
    expect(box).toHaveClass('bad')
    expect(within(box).getByText('Incorrect')).toBeInTheDocument()
    expect(box.querySelector('.verdict-icon')).toHaveAttribute('aria-hidden', 'true')
    expect(within(box).getByText('Your answer')).toBeInTheDocument()
    expect(within(box).getByText('Correct answer')).toBeInTheDocument()
    expect(within(box).getByText('Alpha')).toBeInTheDocument()
    expect(within(box).getByText('Beta')).toBeInTheDocument()
  })

  it('shows the word Correct with an icon and no wrong-answer comparison', async () => {
    vi.mocked(client.submitAnswer).mockResolvedValue({
      questionId: 1, isCorrect: true, needsConfirmation: false, explanation: 'Yes.', correct: { selected: ['a'] },
    })
    render(<Session attempt={attempt(mcq())} />)
    await answerIt()
    const box = await screen.findByRole('status')
    expect(box).toHaveClass('ok')
    expect(within(box).getByText('Correct')).toBeInTheDocument()
    expect(within(box).queryByText('Correct answer')).toBeNull()
  })
})

describe('review list', () => {
  const summary = (results: Partial<client.QuestionOutcome>[]): client.AttemptSummary => ({
    attemptId: 10, form: 'drill', total: results.length, answered: results.length, correct: 0, percent: 0,
    results: results.map((r, i) => ({
      questionId: 1, prompt: 'Pro prompt', answered: true, isCorrect: false, given: { selected: ['a'] },
      explanation: `Pro why ${i}.`, correct: { selected: ['b'] }, ...r,
    })),
  })

  it('marks each item with a verdict class, icon and word and separates the two answers', () => {
    render(<Review summary={summary([{}, { isCorrect: true, given: { selected: ['b'] }, explanation: 'Fine.' }, { answered: false, isCorrect: null, given: null }])} questions={[mcq()]} />)
    const items = screen.getAllByRole('listitem')
    expect(items[0]).toHaveClass('bad')
    expect(within(items[0]).getByText('Incorrect')).toBeInTheDocument()
    expect(within(items[0]).getByText('Your answer')).toBeInTheDocument()
    expect(within(items[0]).getByText('Correct answer')).toBeInTheDocument()
    expect(items[1]).toHaveClass('ok')
    expect(within(items[1]).getByText('Correct')).toBeInTheDocument()
    expect(items[2]).toHaveClass('skipped')
    expect(within(items[2]).getByText('Unanswered')).toBeInTheDocument()
    expect(within(items[2]).getByText('Correct answer')).toBeInTheDocument()
  })

  it('hides the switch without simple text and uses simple prompt and explanation with it', async () => {
    const { unmount } = render(<Review summary={summary([{}])} questions={[mcq()]} />)
    expect(screen.queryByRole('button', { name: 'Simple' })).toBeNull()
    unmount()
    render(<Review summary={summary([{ simpleExplanation: 'Easy why.' }])} questions={[mcq({ simplePrompt: 'Easy prompt' })]} />)
    await userEvent.click(screen.getByRole('button', { name: 'Simple' }))
    expect(screen.getByText('Easy why.')).toBeInTheDocument()
    expect(screen.getByText(/Easy prompt/)).toBeInTheDocument()
  })
})
