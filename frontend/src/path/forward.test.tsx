import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as client from '../api/client'
import { NameIt } from '../modes/NameIt'
import { Session } from '../session/Session'
import { DecisionCard } from './DecisionCard'
import { NextLinks } from './PathNav'
import { StepSummary } from './StepSummary'
import { TryIt } from './TryIt'

vi.mock('../api/client', async (orig) => ({
  ...(await orig<typeof client>()),
  getPath: vi.fn(),
  getTopic: vi.fn(),
  listFlashcards: vi.fn(),
  reviewFlashcard: vi.fn(),
  submitAnswer: vi.fn(),
}))

// Layout itself is CSS (.forward); these check that every forward control sits in that wrapper, last.
const isForward = (el: HTMLElement) => {
  expect(el.parentElement).toHaveClass('forward')
  expect(el.parentElement!.lastElementChild).toBe(el)
}
const path: client.PathData = {
  steps: [{ id: 's1', title: 'One', passMarkPercent: 80, parts: [], percent: 0, bestCheckScore: null, complete: false, status: 'open', warnOnContinue: false, topicIds: [] }],
  overallPercent: 0, next: { stepId: 's1', part: 'nameIt' },
}
const props = { examCode: 'X', stepId: 's1', part: 'x', onComplete: vi.fn() }

beforeEach(() => {
  vi.mocked(client.getPath).mockResolvedValue(path)
  vi.mocked(client.listFlashcards).mockResolvedValue([{ id: 1, term: 'Region', definition: 'A place.' }])
})

describe('forward buttons sit on the right', () => {
  it.each([['summary', StepSummary], ['decision card', DecisionCard]])('Done in the %s', async (_, Part) => {
    render(<Part {...props} />)
    isForward(await screen.findByRole('button', { name: 'Done' }))
  })
  it('Done in try it, after Skip', async () => {
    render(<TryIt {...props} />)
    isForward(await screen.findByRole('button', { name: 'Done' }))
    expect(screen.getByRole('button', { name: 'Skip' }).parentElement).toHaveClass('forward')
  })
  it('Finish in Name it', async () => {
    render(<NameIt {...props} />)
    await userEvent.click(await screen.findByRole('button', { name: /A place/ }))
    isForward(screen.getByRole('button', { name: 'Finish' }))
  })
  it.each([[2, 'Next question'], [1, 'Finish']])('in a session of %i the button is %s', async (count, name) => {
    vi.mocked(client.submitAnswer).mockResolvedValue({ questionId: 1, isCorrect: true, needsConfirmation: false, explanation: 'x', correct: { value: true } })
    const q: client.Question = { id: 1, type: 'truefalse', prompt: 'P', difficulty: 1, tags: [], topicId: 1, scenario: null, options: null, pairs: null, steps: null }
    render(<Session attempt={{ attemptId: 1, form: 'drill', startedAt: '', timeLimitSeconds: null, questions: Array.from({ length: count }, (_, i) => ({ ...q, id: i + 1 })) }} />)
    await userEvent.click(screen.getByRole('radio', { name: 'True' }))
    await userEvent.click(screen.getByRole('button', { name: /submit answer/i }))
    isForward(await screen.findByRole('button', { name }))
  })
  it('the Next link after a part or check', async () => {
    render(<MemoryRouter><NextLinks examCode="X" stepId="s1" part="single" data={path} /></MemoryRouter>)
    isForward(await screen.findByRole('link', { name: /^Next/ }))
  })
})
