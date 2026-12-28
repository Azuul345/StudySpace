import { render, screen, waitFor, within } from '@testing-library/react'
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
  finishAttempt: vi.fn(),
  completePart: vi.fn(),
  getPath: vi.fn(),
}))

const question: client.Question = {
  id: 1, type: 'mcq', prompt: 'Which one?', difficulty: 1, tags: [], topicId: 1,
  scenario: null, options: [{ id: 'a', text: 'Alpha' }, { id: 'b', text: 'Beta' }], pairs: null, steps: null,
}

const step = (over: Partial<client.PathStep>): client.PathStep => ({
  id: 'step-1', title: 'Cloud basics', passMarkPercent: 80, parts: [], percent: 86, bestCheckScore: null,
  complete: false, status: 'open', warnOnContinue: false, topicIds: [], ...over,
})
const pathWith = (s: client.PathStep): client.PathData => ({ steps: [s], overallPercent: 0, next: { stepId: 'step-2', part: 'summary' } })

const summary = (percent: number): client.AttemptSummary => ({
  attemptId: 9, form: 'check', total: 1, answered: 1, correct: percent === 100 ? 1 : 0, percent,
  results: [{ questionId: 1, prompt: 'Which one?', answered: true, isCorrect: percent === 100, given: {}, explanation: 'x', correct: { selected: ['b'] } }],
})

const renderCheck = () =>
  render(
    <MemoryRouter initialEntries={['/exams/CLF-SAA/path/step-1/check']}>
      <Routes><Route path="/exams/:code/path/:stepId/:part" element={<PartPage />} /></Routes>
    </MemoryRouter>,
  )

const playOnce = async () => {
  await userEvent.click(await screen.findByLabelText('Alpha'))
  await userEvent.click(screen.getByRole('button', { name: /submit|check|answer/i }))
  await screen.findByText(/Beta is right/)
  await userEvent.click(screen.getByRole('button', { name: 'Finish' }))
}

beforeEach(() => {
  localStorage.clear()
  // Nothing to resume: any remembered attempt is gone.
  vi.mocked(client.getAttempt).mockReset().mockRejectedValue(new client.ApiError(404, 'Attempt not found.'))
  vi.mocked(client.createAttempt).mockReset().mockResolvedValue({ attemptId: 9, form: 'check', startedAt: '', timeLimitSeconds: null, questions: [question] })
  vi.mocked(client.submitAnswer).mockResolvedValue({ questionId: 1, isCorrect: false, needsConfirmation: false, explanation: 'Beta is right.', correct: { selected: ['b'] } })
  vi.mocked(client.completePart).mockReset()
  vi.mocked(client.getPath).mockReset().mockResolvedValue(pathWith(step({})))
})

describe('step check part', () => {
  it('is headed Final mix on a step with only a check, and Step check otherwise', async () => {
    vi.mocked(client.getPath).mockResolvedValue(pathWith(step({ parts: [{ part: 'check', status: 'todo' }] })))
    const mix = renderCheck()
    expect(await screen.findByRole('heading', { level: 2, name: 'Final mix' })).toBeInTheDocument()
    mix.unmount()

    vi.mocked(client.getPath).mockResolvedValue(pathWith(step({ parts: [{ part: 'summary', status: 'done' }, { part: 'check', status: 'todo' }] })))
    renderCheck()
    await screen.findByText('Which one?')
    expect(screen.getByRole('heading', { level: 2, name: 'Step check' })).toBeInTheDocument()
  })

  it('starts a check attempt for the step', async () => {
    renderCheck()
    await screen.findByText('Which one?')
    expect(client.createAttempt).toHaveBeenCalledWith({ examCode: 'CLF-SAA', form: 'path', stepId: 'step-1', part: 'check' })
    expect(client.createAttempt).toHaveBeenCalledTimes(1)
  })

  it('sends the finished attempt to the server and shows the passing score without a warning', async () => {
    vi.mocked(client.finishAttempt).mockResolvedValue(summary(100))
    vi.mocked(client.completePart).mockResolvedValue(pathWith(step({ bestCheckScore: 100, complete: true, status: 'complete' })))
    renderCheck()
    await playOnce()

    await waitFor(() => expect(client.completePart).toHaveBeenCalledWith('CLF-SAA', 'step-1', 'check', false, 9))
    const status = await screen.findByRole('status')
    expect(status).toHaveTextContent(/100%.*pass mark 80%.*step complete/i)
    expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/not yet complete/i)).not.toBeInTheDocument()
  })

  it('below the pass mark: offers Retry, warns, and still lets the user move on', async () => {
    vi.mocked(client.finishAttempt).mockResolvedValue(summary(0))
    vi.mocked(client.completePart).mockResolvedValue(pathWith(step({ bestCheckScore: 40, status: 'needsRetry', warnOnContinue: true })))
    renderCheck()
    await playOnce()

    const status = await screen.findByRole('status')
    expect(status).toHaveTextContent('0%')
    expect(status).toHaveTextContent(/pass mark 80%/i)
    expect(screen.getByText(/not yet complete/i)).toBeInTheDocument()
    expect(screen.getByText(/best score is 40%/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /^next step/i })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-2/summary')

    await userEvent.click(screen.getByRole('button', { name: /retry/i }))
    await waitFor(() => expect(client.createAttempt).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Which one?')).toBeInTheDocument()
    expect(within(document.body).queryByText(/not yet complete/i)).not.toBeInTheDocument()
  })

  it('shows an error when the score could not be saved', async () => {
    vi.mocked(client.finishAttempt).mockResolvedValue(summary(0))
    vi.mocked(client.completePart).mockRejectedValue(new client.ApiError(500, 'boom'))
    renderCheck()
    await playOnce()

    expect(await screen.findByRole('alert')).toHaveTextContent(/boom/)
  })

  it('final mix (a step with only a check): the result table is grouped by step, with no lesson links', async () => {
    vi.mocked(client.finishAttempt).mockResolvedValue(summary(100))
    const earlier = step({ id: 'step-0', title: 'Networking', topicIds: [1] })
    const mix = step({ title: 'Final mix step', parts: [{ part: 'check', status: 'done' }], complete: true, status: 'complete' })
    vi.mocked(client.completePart).mockResolvedValue({ ...pathWith(mix), steps: [earlier, mix] })
    renderCheck()
    await playOnce()

    expect(await screen.findByRole('cell', { name: 'Networking' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Summary' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Decision card' })).not.toBeInTheDocument()
  })
})
