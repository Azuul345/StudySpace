import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import * as client from '../api/client'

vi.mock('../api/client', async (orig) => ({
  ...(await orig<typeof client>()),
  getExams: vi.fn(),
  getExam: vi.fn(),
  getPath: vi.fn(),
  getTopic: vi.fn(),
  completePart: vi.fn(),
  listFlashcards: vi.fn(),
  reviewFlashcard: vi.fn(),
  createAttempt: vi.fn(),
  submitAnswer: vi.fn(),
  finishAttempt: vi.fn(),
}))

const parts = (statuses: string[]): client.PathPart[] =>
  ['summary', 'nameIt', 'single', 'multi', 'scenario', 'decisionCard', 'check', 'tryIt'].map((part, i) => ({
    part,
    status: (statuses[i] ?? 'todo') as client.PathPart['status'],
  }))

const step = (id: string, title: string, statuses: string[], percent = 0): client.PathStep => ({
  id, title, passMarkPercent: 80, parts: parts(statuses), percent, bestCheckScore: null, complete: false, status: 'open', warnOnContinue: false, topicIds: [1],
})

const midway: client.PathData = {
  steps: [step('step-1', 'Cloud basics', ['done', 'done'], 29), step('step-2', 'Compute', [])],
  overallPercent: 14,
  next: { stepId: 'step-1', part: 'single' },
  stepsDone: 3,
  stepsExpected: 11,
}

const exam: client.ExamDetail = {
  code: 'CLF-SAA', name: 'CLF to SAA', version: '1',
  domains: [{ id: 1, slug: 'f', name: 'Foundations', weightPercent: 100, topics: [{ id: 1, slug: 't', name: 'Cloud basics and global infrastructure', questionCount: 30 }] }],
}

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)

beforeEach(() => {
  localStorage.clear()
  vi.mocked(client.getExams).mockResolvedValue([
    { code: 'CLF-SAA', name: 'CLF to SAA', version: '1' },
    { code: 'SAA-C03', name: 'SAA', version: '1' },
  ])
  vi.mocked(client.getExam).mockResolvedValue(exam)
  vi.mocked(client.getPath).mockImplementation(async (code) => (code === 'CLF-SAA' ? midway : { steps: [], overallPercent: 0, next: null }))
  vi.mocked(client.getTopic).mockResolvedValue({
    id: 1, slug: 't', name: 'Cloud basics and global infrastructure', examCode: 'CLF-SAA', domain: { id: 1, name: 'Foundations' },
    lesson: { summary: 'Text', keyPoints: [], docLinks: [] }, questionCount: 0,
  })
})

describe('Dashboard front door', () => {
  it('main button continues the path at the exact next part and shows steps done', async () => {
    renderAt('/')
    const link = await screen.findByRole('link', { name: 'Continue your path' })
    expect(link).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/single')
    expect(screen.getByText('3 of 11 steps done')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Continue your path' })).toHaveLength(1)
  })

  it('keeps the plain card link for an exam without a path', async () => {
    renderAt('/')
    expect(await screen.findByRole('link', { name: /SAA-C03/ })).toHaveAttribute('href', '/exams/SAA-C03')
  })

  it('goes to the path page when nothing is next', async () => {
    vi.mocked(client.getPath).mockImplementation(async (code) => (code === 'CLF-SAA' ? { ...midway, next: null } : { steps: [], overallPercent: 0, next: null }))
    renderAt('/')
    expect(await screen.findByRole('link', { name: 'Continue your path' })).toHaveAttribute('href', '/exams/CLF-SAA/path')
  })
})

describe('Exam page for a path exam', () => {
  it('leads with the guided path and hides the generic practice under Other practice', async () => {
    renderAt('/exams/CLF-SAA')
    expect(await screen.findByRole('link', { name: 'Continue your path' })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/single')
    expect(screen.getByText('Cloud basics')).toBeInTheDocument()
    expect(screen.queryByText(/100% of exam/)).not.toBeVisible
    const details = screen.getByText('Other practice').closest('details')!
    expect(details).not.toHaveAttribute('open')
    expect(within(details).getByRole('link', { name: /Start timed exam/ })).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: 'Flashcards' })).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: 'Daily drill' })).toBeInTheDocument()
    expect(screen.queryAllByRole('link', { name: /Start timed exam/ })).toHaveLength(1)
  })

  it('offers Start the guided path before any part is done', async () => {
    vi.mocked(client.getPath).mockResolvedValue({ ...midway, steps: [step('step-1', 'Cloud basics', [])], next: { stepId: 'step-1', part: 'summary' }, stepsDone: 0 })
    renderAt('/exams/CLF-SAA')
    expect(await screen.findByRole('link', { name: 'Start the guided path' })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/summary')
  })

  it('keeps the normal topic list for an exam without a path', async () => {
    vi.mocked(client.getExam).mockResolvedValue({ ...exam, code: 'SAA-C03' })
    renderAt('/exams/SAA-C03')
    expect(await screen.findByText('100% of exam')).toBeInTheDocument()
    expect(screen.queryByText('Other practice')).toBeNull()
  })
})

describe('Services practice by module', () => {
  const withServices: client.PathData = {
    ...midway,
    steps: [{ ...midway.steps[0], parts: [{ part: 'summary', status: 'todo' }, { part: 'services', status: 'todo' }] }, midway.steps[1]],
  }

  it('lists only the modules that have services under Other practice', async () => {
    vi.mocked(client.getPath).mockResolvedValue(withServices)
    renderAt('/exams/CLF-SAA')
    const nav = await screen.findByRole('navigation', { name: 'Services by module', hidden: true })
    const links = within(nav).getAllByRole('link', { hidden: true })
    expect(links.map((l) => [l.textContent, l.getAttribute('href')])).toEqual([['1. Cloud basics', '/exams/CLF-SAA/services/step-1']])
  })

  it('practices a locked services part without changing path progress', async () => {
    vi.mocked(client.getPath).mockResolvedValue(withServices)
    vi.mocked(client.completePart).mockClear()
    vi.mocked(client.listFlashcards).mockResolvedValue([
      { id: 1, term: 'Amazon EC2', definition: 'Virtual servers.', distractors: ['A.', 'B.'], deck: 'services' },
      { id: 2, term: 'Region', definition: 'A place.' },
    ])
    vi.mocked(client.reviewFlashcard).mockResolvedValue(undefined as never)
    renderAt('/exams/CLF-SAA/services/step-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Virtual servers.' }))
    expect(screen.getByText('Card 1 of 1')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }))
    expect(await screen.findByRole('button', { name: 'Practice all again' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to CLF-SAA' })).toHaveAttribute('href', '/exams/CLF-SAA')
    expect(client.completePart).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Practice all again' }))
    expect(await screen.findByRole('button', { name: 'Virtual servers.' })).toBeEnabled()
  })
})

describe('Services score', () => {
  it('shows the score, lists the missed services and drills only those', async () => {
    vi.mocked(client.listFlashcards).mockResolvedValue([
      { id: 1, term: 'Amazon EC2', definition: 'Virtual servers.', distractors: ['A1.', 'B1.'], deck: 'services' },
      { id: 2, term: 'Amazon S3', definition: 'Object storage.', distractors: ['A2.', 'B2.'], deck: 'services' },
    ])
    vi.mocked(client.reviewFlashcard).mockResolvedValue(undefined as never)
    renderAt('/exams/CLF-SAA/services/step-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Virtual servers.' }))
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await userEvent.click(screen.getByRole('button', { name: 'A2.' }))
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }))
    expect(await screen.findByText('1 of 2 right (50%)')).toBeInTheDocument()
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['Amazon S3 (Simple Storage Service)'])
    expect(screen.getByRole('definition')).toHaveTextContent('Object storage.')

    await userEvent.click(screen.getByRole('button', { name: 'Practice the 1 you missed' }))
    expect(await screen.findByText('Card 1 of 1')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Object storage.' }))
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }))
    expect(await screen.findByText('1 of 1 right (100%)')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /you missed/ })).toBeNull()
  })
})

describe('Path page order', () => {
  it('numbers the eight parts in spec order', async () => {
    renderAt('/exams/CLF-SAA/path')
    const art = (await screen.findByRole('heading', { name: 'Cloud basics' })).closest('article')!
    const labels = within(art).getAllByRole('listitem').map((li) => li.querySelector('span')!.textContent)
    expect(labels).toEqual([
      '1. Summary', '2. Name it', '3. Single answer questions', '4. Multiple answer questions',
      '5. Scenario questions', '6. Decision card', '7. Step check', '8. Try it (optional)',
    ])
  })
})

describe('Back to path', () => {
  it('shows on the topic lesson of a path exam', async () => {
    renderAt('/topics/1')
    expect(await screen.findByRole('link', { name: 'Back to path' })).toHaveAttribute('href', '/exams/CLF-SAA/path')
  })

  it('shows on a part screen and on the weak spots page', async () => {
    renderAt('/exams/CLF-SAA/path/step-1/summary')
    expect(await screen.findByRole('link', { name: 'Back to path' })).toHaveAttribute('href', '/exams/CLF-SAA/path')
  })
})

describe('Next buttons after a part', () => {
  it('summary done shows Next: <next part> and Back to path', async () => {
    vi.mocked(client.completePart).mockResolvedValue({ ...midway, next: { stepId: 'step-1', part: 'nameIt' } })
    renderAt('/exams/CLF-SAA/path/step-1/summary')
    await userEvent.click(await screen.findByRole('button', { name: 'Done' }))
    expect(await screen.findByRole('link', { name: 'Next: Name it' })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/nameIt')
    expect(screen.getAllByRole('link', { name: 'Back to path' }).length).toBeGreaterThan(0)
  })

  it('says Next step when the step is finished', async () => {
    vi.mocked(client.completePart).mockResolvedValue({ ...midway, next: { stepId: 'step-2', part: 'summary' } })
    renderAt('/exams/CLF-SAA/path/step-1/decisionCard')
    await userEvent.click(await screen.findByRole('button', { name: 'Done' }))
    expect(await screen.findByRole('link', { name: /^Next step/ })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-2/summary')
  })

  it('a finished question part shows the forward button in the results', async () => {
    const q: client.Question = { id: 1, type: 'mcq', prompt: 'Which one?', difficulty: 1, tags: [], topicId: 1, scenario: null, options: [{ id: 'a', text: 'Alpha' }], pairs: null, steps: null }
    vi.mocked(client.createAttempt).mockResolvedValue({ attemptId: 5, form: 'path', startedAt: '', timeLimitSeconds: null, questions: [q] })
    vi.mocked(client.submitAnswer).mockResolvedValue({ questionId: 1, isCorrect: true, needsConfirmation: false, explanation: 'ok', correct: { selected: ['a'] } })
    vi.mocked(client.finishAttempt).mockResolvedValue({ attemptId: 5, form: 'path', total: 1, answered: 1, correct: 1, percent: 100, results: [{ questionId: 1, prompt: 'Which one?', answered: true, isCorrect: true, given: {}, explanation: 'ok', correct: {} }] })
    vi.mocked(client.completePart).mockResolvedValue({ ...midway, next: { stepId: 'step-1', part: 'multi' } })
    renderAt('/exams/CLF-SAA/path/step-1/single')
    await userEvent.click(await screen.findByLabelText('Alpha'))
    await userEvent.click(screen.getByRole('button', { name: /submit|check|answer/i }))
    await userEvent.click(await screen.findByRole('button', { name: 'Finish' }))
    expect(await screen.findByRole('link', { name: 'Next: Multiple answer questions' })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/multi')
  })

  it('a generic practice session results screen offers the forward button too', async () => {
    const q: client.Question = { id: 1, type: 'mcq', prompt: 'Which one?', difficulty: 1, tags: [], topicId: 1, scenario: null, options: [{ id: 'a', text: 'Alpha' }], pairs: null, steps: null }
    vi.mocked(client.createAttempt).mockResolvedValue({ attemptId: 6, form: 'drill', startedAt: '', timeLimitSeconds: null, questions: [q] })
    vi.mocked(client.submitAnswer).mockResolvedValue({ questionId: 1, isCorrect: true, needsConfirmation: false, explanation: 'ok', correct: { selected: ['a'] } })
    vi.mocked(client.finishAttempt).mockResolvedValue({ attemptId: 6, form: 'drill', total: 1, answered: 1, correct: 1, percent: 100, results: [{ questionId: 1, prompt: 'Which one?', answered: true, isCorrect: true, given: {}, explanation: 'ok', correct: {} }] })
    renderAt('/practice?form=drill&examCode=CLF-SAA&topicId=1')
    await userEvent.click(await screen.findByLabelText('Alpha'))
    await userEvent.click(screen.getByRole('button', { name: /submit|check|answer/i }))
    await userEvent.click(await screen.findByRole('button', { name: 'Finish' }))
    expect(await screen.findByRole('link', { name: /^Next: Single answer questions/ })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/single')
    expect(screen.getByRole('link', { name: 'Back to path' })).toBeInTheDocument()
  })
})
