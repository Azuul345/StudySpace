import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import * as client from '../api/client'

vi.mock('../api/client', async (orig) => ({
  ...(await orig<typeof client>()),
  getBank: vi.fn(), getPath: vi.fn(), getTopic: vi.fn(), createAttempt: vi.fn(), finishAttempt: vi.fn(), submitAnswer: vi.fn(),
}))

const step = (id: string, title: string, topicIds: number[]): client.PathStep => ({
  id, title, passMarkPercent: 80, parts: [], percent: 0, bestCheckScore: null, complete: false, status: 'open', warnOnContinue: false, topicIds,
})
const path: client.PathData = { steps: [step('step-1', 'Cloud basics', [1, 2]), step('step-2', 'Compute', [3])], overallPercent: 0, next: null }

const bankWith = (...topicIds: number[]): client.Bank => ({
  total: topicIds.length,
  groups: topicIds.length
    ? [{ stepId: 'step-1', title: 'Cloud basics', count: topicIds.length, sections: [{ part: 'single', count: topicIds.length }] }]
    : [],
  categories: [{ domainId: 1, domainName: 'D', items: topicIds.map((topicId, i) => ({ questionId: i + 1, topicId, topicName: 't', prompt: `Q${i}`, consecutiveCorrect: 0, countedToday: false, lastWrongAt: null })) }],
})

const lesson = (title: string): client.TopicDetail => ({
  id: 1, slug: 's', name: 'n', examCode: 'CLF-SAA', domain: { id: 1, name: 'D' }, questionCount: 1,
  lesson: { summary: 's', keyPoints: [], docLinks: [], decisionCards: [{ title, chooseWhen: ['when x'] }] },
})

const attempt: client.Attempt = {
  attemptId: 9, form: 'bank', startedAt: '2026-12-21T12:00:00Z', timeLimitSeconds: null,
  questions: [{ id: 1, type: 'mcq', prompt: 'Which?', difficulty: 1, tags: [], topicId: 1, scenario: null, options: [{ id: 'a', text: 'Alpha' }, { id: 'b', text: 'Beta' }], pairs: null, steps: null }],
}

const renderPage = () => render(<MemoryRouter initialEntries={['/exams/CLF-SAA/weak-spots']}><App /></MemoryRouter>)

beforeEach(() => {
  vi.mocked(client.getPath).mockResolvedValue(path)
  vi.mocked(client.getTopic).mockImplementation(async (id) => lesson(`Card of topic ${id}`))
  vi.mocked(client.createAttempt).mockResolvedValue(attempt)
  vi.mocked(client.submitAnswer).mockResolvedValue({ questionId: 1, isCorrect: true, needsConfirmation: false, explanation: 'Because', correct: 'a' } as client.AnswerResult)
  vi.mocked(client.finishAttempt).mockResolvedValue({ attemptId: 9, form: 'bank', total: 1, answered: 1, correct: 1, percent: 100, results: [] } as unknown as client.AttemptSummary)
})

describe('Review weak spots', () => {
  it('shows a friendly message and no button when nothing is active', async () => {
    vi.mocked(client.getBank).mockResolvedValue(bankWith())
    renderPage()
    expect(await screen.findByText(/no weak spots/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /review all/i })).toBeNull()
  })

  it('shows only the decision cards of steps with active questions, then starts a bank session for this pack', async () => {
    vi.mocked(client.getBank).mockResolvedValue(bankWith(3))
    renderPage()
    expect(await screen.findByText('Card of topic 3')).toBeInTheDocument()
    expect(screen.queryByText('Card of topic 1')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Review all (1)' }))
    expect(client.createAttempt).toHaveBeenCalledWith({ form: 'bank', examCode: 'CLF-SAA' })
    expect(await screen.findByText('Which?')).toBeInTheDocument()
  })

  it.each([[1, '1 of 2 questions: today already counted'], [0, null]])('notes how many are already counted today (%i)', async (counted, note) => {
    const bank = bankWith(1, 1)
    bank.categories[0].items.forEach((item, i) => (item.countedToday = i < counted))
    vi.mocked(client.getBank).mockResolvedValue(bank)
    renderPage()
    await screen.findByRole('button', { name: 'Review all (2)' })
    if (note) expect(screen.getByText(new RegExp(note))).toBeInTheDocument()
    else expect(screen.queryByText(/today already counted/)).toBeNull()
  })

  it('puts the play buttons before the decision cards', async () => {
    vi.mocked(client.getBank).mockResolvedValue(bankWith(1))
    renderPage()
    const card = (await screen.findAllByText('Card of topic 1'))[0]
    const play = screen.getByRole('button', { name: 'Review all (1)' })
    expect(play.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows a comparison card as the same table', async () => {
    vi.mocked(client.getBank).mockResolvedValue(bankWith(1))
    const topic = lesson('Compare')
    topic.lesson!.decisionCards![0].options = [{ name: 'S3', what: 'Objects.', chooseWhen: 'Files.', dontChooseWhen: 'Disks.' }]
    vi.mocked(client.getTopic).mockResolvedValue(topic)
    renderPage()
    expect(await screen.findAllByRole('table', { name: 'Compare' })).toHaveLength(2) // one per topic of the step
    expect(screen.getAllByRole('heading', { level: 4, name: 'Compare' })).toHaveLength(2)
  })

  it('shows the cards again after the session finishes', async () => {
    vi.mocked(client.getBank).mockResolvedValue(bankWith(1))
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /review all/i }))
    await userEvent.click(await screen.findByLabelText(/alpha/i))
    await userEvent.click(screen.getByRole('button', { name: /submit|check/i }))
    await userEvent.click(await screen.findByRole('button', { name: /finish/i }))
    await waitFor(() => expect(screen.getAllByText('Card of topic 1').length).toBeGreaterThan(0))
    expect(screen.getByRole('heading', { name: /after the session/i })).toBeInTheDocument()
  })
})

describe('Weak spot groups', () => {
  const grouped: client.Bank = {
    ...bankWith(1, 1, 1),
    groups: [
      { stepId: 'step-1', title: 'Cloud basics', count: 2, sections: [{ part: 'single', count: 1 }, { part: 'scenario', count: 1 }] },
      { stepId: '', title: 'Other', count: 1, sections: [{ part: 'other', count: 1 }] },
    ],
  }
  const request = { form: 'bank', examCode: 'CLF-SAA' }

  it.each([
    ['Review all (3)', request],
    ['Review Cloud basics (2)', { ...request, stepId: 'step-1' }],
    ['Review Cloud basics: Scenario questions (1)', { ...request, stepId: 'step-1', part: 'scenario' }],
    ['Review Other (1)', { ...request, stepId: '' }],
  ])('"%s" plays that group', async (name, expected) => {
    vi.mocked(client.getBank).mockResolvedValue(grouped)
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name }))
    expect(client.createAttempt).toHaveBeenLastCalledWith(expected)
  })

  it('offers only "all" for an exam without a path', async () => {
    vi.mocked(client.getPath).mockResolvedValue({ steps: [], overallPercent: 0, next: null })
    vi.mocked(client.getBank).mockResolvedValue({ ...bankWith(1, 1), groups: [{ stepId: '', title: 'Other', count: 2, sections: [{ part: 'other', count: 2 }] }] })
    renderPage()
    expect(await screen.findByRole('button', { name: 'Review all (2)' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /review other/i })).toBeNull()
    expect(screen.queryByText(/no weak spots/i)).toBeNull()
  })

  it('reloads the counts when choosing again after a session', async () => {
    vi.mocked(client.getBank).mockResolvedValueOnce(bankWith(1, 1)).mockResolvedValue(bankWith(1))
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Review all (2)' }))
    await userEvent.click(await screen.findByLabelText(/alpha/i))
    await userEvent.click(screen.getByRole('button', { name: /submit|check/i }))
    await userEvent.click(await screen.findByRole('button', { name: /finish/i }))
    await userEvent.click(await screen.findByRole('button', { name: /choose what to review/i }))
    expect(await screen.findByRole('button', { name: 'Review all (1)' })).toBeInTheDocument()
  })
})

describe('Path page link', () => {
  it('has one Review weak spots button for this exam', async () => {
    render(<MemoryRouter initialEntries={['/exams/CLF-SAA/path']}><App /></MemoryRouter>)
    const link = await screen.findByRole('link', { name: /review weak spots/i })
    expect(link).toHaveAttribute('href', '/exams/CLF-SAA/weak-spots')
  })
})
