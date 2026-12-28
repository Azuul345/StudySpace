import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as client from '../api/client'
import { PartPage } from './PathPage'

vi.mock('../api/client', async (orig) => ({
  ...(await orig<typeof client>()),
  createAttempt: vi.fn(),
  submitAnswer: vi.fn(),
  finishAttempt: vi.fn(),
  completePart: vi.fn(),
}))

const question: client.Question = {
  id: 1, type: 'mcq', prompt: 'Which one?', difficulty: 1, tags: [], topicId: 1,
  scenario: null, options: [{ id: 'a', text: 'Alpha' }, { id: 'b', text: 'Beta' }], pairs: null, steps: null,
}

const renderPart = (part: string) =>
  render(
    <MemoryRouter initialEntries={[`/exams/CLF-SAA/path/step-1/${part}`]}>
      <Routes><Route path="/exams/:code/path/:stepId/:part" element={<PartPage />} /></Routes>
    </MemoryRouter>,
  )

beforeEach(() => {
  localStorage.clear()
  vi.mocked(client.createAttempt).mockResolvedValue({ attemptId: 5, form: 'path', startedAt: '', timeLimitSeconds: null, questions: [question] })
  vi.mocked(client.submitAnswer).mockResolvedValue({
    questionId: 1, isCorrect: false, needsConfirmation: false, explanation: 'Beta is right; Alpha is a storage service.', correct: { selected: ['b'] },
  })
  vi.mocked(client.finishAttempt).mockResolvedValue({
    attemptId: 5, form: 'path', total: 1, answered: 1, correct: 0, percent: 0,
    results: [{ questionId: 1, prompt: 'Which one?', answered: true, isCorrect: false, given: {}, explanation: 'x', correct: { selected: ['b'] } }],
  })
  vi.mocked(client.completePart).mockResolvedValue({ steps: [], overallPercent: 0, next: null })
})

describe.each(['single', 'multi', 'scenario'])('%s part', (part) => {
  it('starts a path attempt for the step and part', async () => {
    renderPart(part)
    await screen.findByText('Which one?')
    expect(client.createAttempt).toHaveBeenCalledWith({ examCode: 'CLF-SAA', form: 'path', stepId: 'step-1', part })
    expect(client.createAttempt).toHaveBeenCalledTimes(1)
  })
})

describe('question part session', () => {
  it('shows the explanation after an answer and completes the part on finish', async () => {
    renderPart('single')
    await userEvent.click(await screen.findByLabelText('Alpha'))
    await userEvent.click(screen.getByRole('button', { name: /submit|check|answer/i }))
    expect(await screen.findByText(/Alpha is a storage service/)).toBeInTheDocument()
    expect(client.completePart).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Finish' }))
    await waitFor(() => expect(client.completePart).toHaveBeenCalledWith('CLF-SAA', 'step-1', 'single', false))
    expect(await screen.findByText('Part complete.')).toBeInTheDocument()
  })

  it('shows the server message when no questions are available', async () => {
    vi.mocked(client.createAttempt).mockRejectedValue(new client.ApiError(409, 'No verified questions are available for this practice form.'))
    renderPart('multi')
    expect(await screen.findByRole('alert')).toHaveTextContent(/No verified questions/)
    expect(client.completePart).not.toHaveBeenCalled()
  })

  it('reports a failure to save progress', async () => {
    vi.mocked(client.completePart).mockRejectedValue(new client.ApiError(409, 'Part is locked.'))
    renderPart('single')
    await userEvent.click(await screen.findByLabelText('Alpha'))
    await userEvent.click(screen.getByRole('button', { name: /submit|check|answer/i }))
    await userEvent.click(await screen.findByRole('button', { name: 'Finish' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Part is locked/)
  })
})
