import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as client from '../api/client'
import { PartPage } from '../pages/PathPage'

vi.mock('../api/client', async (orig) => ({
  ...(await orig<typeof client>()),
  createAttempt: vi.fn(),
  getAttempt: vi.fn(),
  submitAnswer: vi.fn(),
  getPath: vi.fn(),
}))

const question = (id: number): client.Question => ({
  id, type: 'mcq', prompt: `Question number ${id}?`, difficulty: 1, tags: [], topicId: 1,
  scenario: null, options: [{ id: 'a', text: 'Alpha' }, { id: 'b', text: 'Beta' }], pairs: null, steps: null,
})
const attempt: client.Attempt = { attemptId: 9, form: 'check', startedAt: '', timeLimitSeconds: null, questions: [question(1), question(2)] }
const graded = { questionId: 1, isCorrect: false, needsConfirmation: false, explanation: 'Beta is right.', correct: { selected: ['b'] } }

const renderCheck = () =>
  render(
    <MemoryRouter initialEntries={['/exams/CLF-SAA/path/step-1/check']}>
      <Routes><Route path="/exams/:code/path/:stepId/:part" element={<PartPage />} /></Routes>
    </MemoryRouter>,
  )

beforeEach(() => {
  localStorage.clear()
  vi.mocked(client.createAttempt).mockReset().mockResolvedValue(attempt)
  vi.mocked(client.getAttempt).mockReset()
  vi.mocked(client.submitAnswer).mockResolvedValue(graded)
  vi.mocked(client.getPath).mockResolvedValue({ steps: [], overallPercent: 0, next: null })
})

describe('leaving a step check and coming back', () => {
  it('continues at the first unanswered question, with earlier answers marked', async () => {
    const first = renderCheck()
    await userEvent.click(await screen.findByLabelText('Alpha'))
    await userEvent.click(screen.getByRole('button', { name: /submit answer/i }))
    await screen.findByText(/Beta is right/)
    first.unmount()

    vi.mocked(client.getAttempt).mockResolvedValue({ ...attempt, finishedAt: null, answers: [{ ...graded, given: { selected: ['a'] } }] })
    renderCheck()

    expect(await screen.findByText('Question 2 of 2')).toBeInTheDocument()
    expect(client.getAttempt).toHaveBeenCalledWith(9)
    expect(client.createAttempt).toHaveBeenCalledTimes(1)

    await userEvent.click(screen.getByRole('button', { name: 'Previous question' }))
    expect(screen.getByText('Question 1 of 2')).toBeInTheDocument()
    expect(screen.getByText('Incorrect')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Alpha/ })).toBeChecked()

    await userEvent.click(screen.getByRole('button', { name: 'Next question' }))
    expect(screen.getByText('Question 2 of 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /submit answer/i })).toBeInTheDocument()
  })

  it('starts a new check when the saved one is finished', async () => {
    localStorage.setItem('studyspace.attempt.CLF-SAA/step-1/check', '9')
    vi.mocked(client.getAttempt).mockResolvedValue({ ...attempt, finishedAt: '2026-01-01T00:00:00Z', answers: [] })
    renderCheck()
    await screen.findByText('Question 1 of 2')
    expect(client.createAttempt).toHaveBeenCalledTimes(1)
  })
})
