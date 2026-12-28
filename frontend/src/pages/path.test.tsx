import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import * as client from '../api/client'

vi.mock('../api/client', async (orig) => ({
  ...(await orig<typeof client>()),
  getExams: vi.fn(),
  getPath: vi.fn(),
  completePart: vi.fn(),
}))

const parts = (statuses: string[]): client.PathPart[] =>
  ['summary', 'nameIt', 'single', 'multi', 'scenario', 'decisionCard', 'check', 'tryIt'].map((part, i) => ({
    part,
    status: (statuses[i] ?? 'todo') as client.PathPart['status'],
  }))

const fresh: client.PathData = {
  steps: [
    { id: 'step-1', title: 'Cloud basics', passMarkPercent: 80, parts: parts([]), percent: 0, bestCheckScore: null, complete: false, status: 'open', warnOnContinue: false, topicIds: [] },
    { id: 'step-2', title: 'Compute', passMarkPercent: 80, parts: parts([]), percent: 0, bestCheckScore: null, complete: false, status: 'open', warnOnContinue: false, topicIds: [] },
  ],
  overallPercent: 0,
  next: { stepId: 'step-1', part: 'summary' },
}

const midway: client.PathData = {
  steps: [
    {
      id: 'step-1', title: 'Cloud basics', passMarkPercent: 80,
      parts: parts(['done', 'skipped']), percent: 29, bestCheckScore: null, complete: false, status: 'open', warnOnContinue: false, topicIds: [],
    },
    fresh.steps[1],
  ],
  overallPercent: 14,
  next: { stepId: 'step-1', part: 'single' },
}

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)

beforeEach(() => {
  vi.mocked(client.getExams).mockResolvedValue([
    { code: 'CLF-SAA', name: 'CLF to SAA', version: '1' },
    { code: 'SAA-C03', name: 'SAA', version: '1' },
  ])
  vi.mocked(client.getPath).mockImplementation(async (code) => {
    if (code === 'CLF-SAA') return fresh
    return { steps: [], overallPercent: 0, next: null }
  })
  vi.mocked(client.completePart).mockResolvedValue(midway)
})

describe('Dashboard path link', () => {
  it('offers Continue your path only for exams that have one', async () => {
    renderAt('/')
    const link = await screen.findByRole('link', { name: 'Continue your path' })
    expect(link).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/summary')
    expect(screen.getAllByRole('link', { name: 'Continue your path' })).toHaveLength(1)
  })
})

describe('Path page', () => {
  it('shows steps done out of 11 and the percent to go while not ready', async () => {
    vi.mocked(client.getPath).mockResolvedValue({ ...fresh, stepsDone: 2, stepsTotal: 2, stepsExpected: 11, percentToGo: 82, saaReady: false })
    renderAt('/exams/CLF-SAA/path')
    expect(await screen.findByText(/2 of 11 steps done, 82% to go/i)).toBeInTheDocument()
    expect(screen.queryByText(/saa-ready/i)).not.toBeInTheDocument()
  })

  it('shows the SAA-ready banner when the server says ready', async () => {
    vi.mocked(client.getPath).mockResolvedValue({ ...fresh, stepsDone: 11, stepsTotal: 11, stepsExpected: 11, percentToGo: 0, saaReady: true })
    renderAt('/exams/CLF-SAA/path')
    expect(await screen.findByText(/saa-ready/i)).toBeInTheDocument()
  })

  it('warns on a step whose check is below the pass mark, links a retry, and keeps the next step reachable', async () => {
    vi.mocked(client.getPath).mockResolvedValue({
      steps: [
        { ...fresh.steps[0], parts: parts(['done', 'done', 'done', 'done', 'done', 'done', 'done']), percent: 100, bestCheckScore: 60, status: 'needsRetry', warnOnContinue: true },
        fresh.steps[1],
      ],
      overallPercent: 50,
      next: { stepId: 'step-2', part: 'summary' },
    })
    renderAt('/exams/CLF-SAA/path')
    const step = (await screen.findByRole('heading', { name: /Cloud basics/ })).closest('article')!
    expect(within(step).getByText(/not yet complete/i)).toHaveTextContent(/60%/)
    expect(within(step).getByRole('link', { name: /retry the check/i })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/check')
    expect(screen.getByRole('link', { name: /continue/i })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-2/summary')
    expect(screen.getByText(/earlier step is not yet complete/i)).toBeInTheDocument()
  })

  it('shows no warning when every check is passed', async () => {
    renderAt('/exams/CLF-SAA/path')
    await screen.findByRole('link', { name: /continue/i })
    expect(screen.queryByText(/not yet complete/i)).not.toBeInTheDocument()
  })

  it('fresh state: Continue goes to step 1, first part', async () => {
    renderAt('/exams/CLF-SAA/path')
    const cont = await screen.findByRole('link', { name: /continue/i })
    expect(cont).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/summary')
    expect(screen.getByRole('progressbar', { name: /overall/i })).toHaveAttribute('aria-valuenow', '0')
  })

  it('lists steps with percent and part states', async () => {
    vi.mocked(client.getPath).mockResolvedValue(midway)
    renderAt('/exams/CLF-SAA/path')
    const step = (await screen.findByRole('heading', { name: /Cloud basics/ })).closest('article')!
    expect(within(step).getByText('29%')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: /overall/i })).toHaveAttribute('aria-valuenow', '14')
    expect(within(step).getByText(/Summary/).closest('li')).toHaveTextContent(/done/i)
    expect(within(step).getByText(/Name it/).closest('li')).toHaveTextContent(/skipped/i)
    expect(within(step).getByText(/Single answer/).closest('li')).toHaveTextContent(/next/i)
    expect(within(step).getByText(/Multiple answer/).closest('li')).toHaveTextContent(/locked/i)
    expect(screen.getByRole('link', { name: /continue/i })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/single')
  })

  it('skips an open part', async () => {
    vi.mocked(client.getPath).mockResolvedValue(midway)
    renderAt('/exams/CLF-SAA/path')
    const row = (await screen.findAllByText(/Single answer/))[0].closest('li')!
    fireEvent.click(within(row).getByRole('button', { name: /skip/i }))
    await waitFor(() => expect(client.completePart).toHaveBeenCalledWith('CLF-SAA', 'step-1', 'single', true))
  })

  it('has no Skip button on locked parts', async () => {
    vi.mocked(client.getPath).mockResolvedValue(midway)
    renderAt('/exams/CLF-SAA/path')
    const row = (await screen.findAllByText(/Multiple answer/))[0].closest('li')!
    expect(within(row).queryByRole('button')).toBeNull()
  })

  it('says the remaining steps are not available yet when the pack has no more', async () => {
    vi.mocked(client.getPath).mockResolvedValue({ ...midway, next: null, stepsExpected: 11 })
    renderAt('/exams/CLF-SAA/path')
    await screen.findByRole('heading', { name: /Cloud basics/ })
    expect(screen.queryByRole('link', { name: /continue/i })).toBeNull()
    expect(screen.getByText(/remaining steps are not available yet/i)).toBeInTheDocument()
    expect(screen.queryByText(/nothing left/i)).toBeNull()
  })

  it('says nothing is left only when the full path is in the pack', async () => {
    const steps = Array.from({ length: 11 }, (_, i) => ({ ...fresh.steps[0], id: `step-${i + 1}`, title: `Step ${i + 1}` }))
    vi.mocked(client.getPath).mockResolvedValue({ ...fresh, steps, next: null, stepsExpected: 11 })
    renderAt('/exams/CLF-SAA/path')
    expect(await screen.findByText(/nothing left/i)).toBeInTheDocument()
    expect(screen.queryByText(/not available yet/i)).toBeNull()
  })
})

describe('Part page', () => {
  it('rejects unknown parts', async () => {
    renderAt('/exams/CLF-SAA/path/step-1/%3Cb%3Ex%3C%2Fb%3E')
    expect(await screen.findByText(/unknown part/i)).toBeInTheDocument()
  })
})

describe('Try it entry', () => {
  it('links to the optional Try it part of each step', async () => {
    renderAt('/exams/CLF-SAA/path')
    await screen.findByText('Overall')
    expect(screen.getAllByRole('link', { name: /^Open Try it/ }).map((a) => a.getAttribute('href'))).toEqual([
      '/exams/CLF-SAA/path/step-1/tryIt',
      '/exams/CLF-SAA/path/step-2/tryIt',
    ])
  })
})

describe('Folding steps', () => {
  beforeEach(() => localStorage.clear())
  const toggle = (name: RegExp) => screen.findByRole('button', { name })

  it('folds one step, hiding its parts and leaving the others open', async () => {
    renderAt('/exams/CLF-SAA/path')
    const first = await toggle(/Cloud basics/)
    expect(first).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(first)
    expect(first).toHaveAttribute('aria-expanded', 'false')
    const step = first.closest('article')!
    expect(within(step).queryByRole('link')).not.toBeInTheDocument()
    expect(within(step).getByText('0%')).toBeInTheDocument()
    expect(within(screen.getByRole('heading', { name: /Compute/ }).closest('article')!).getAllByRole('link').length).toBeGreaterThan(0)
    fireEvent.click(first)
    expect(within(step).getAllByRole('link').length).toBeGreaterThan(0)
  })

  it('remembers folded steps after leaving the page and coming back', async () => {
    const view = renderAt('/exams/CLF-SAA/path')
    fireEvent.click(await toggle(/Cloud basics/))
    view.unmount()
    renderAt('/exams/CLF-SAA/path')
    expect(await toggle(/Cloud basics/)).toHaveAttribute('aria-expanded', 'false')
    expect(await toggle(/Compute/)).toHaveAttribute('aria-expanded', 'true')
  })

  it('shows everything when the stored value is unreadable', async () => {
    localStorage.setItem('studyspace.foldedSteps.CLF-SAA', 'not json')
    renderAt('/exams/CLF-SAA/path')
    expect(await toggle(/Cloud basics/)).toHaveAttribute('aria-expanded', 'true')
  })
})

describe('question counts', () => {
  const counted: client.PathData = {
    ...fresh,
    steps: [
      {
        ...fresh.steps[0],
        questions: {
          total: 85,
          correct: 12,
          sections: [
            { part: 'single', total: 35, correct: 7 },
            { part: 'multi', total: 25, correct: 3 },
            { part: 'scenario', total: 10, correct: 1 },
            { part: 'check', total: 15, correct: 1 },
          ],
        },
      },
    ],
  }
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(client.getPath).mockResolvedValue(counted)
  })

  it('shows the step totals, also when the step is folded', async () => {
    renderAt('/exams/CLF-SAA/path')
    const total = await screen.findByText('12 / 85 correct')
    fireEvent.click(screen.getByRole('button', { name: 'Cloud basics' }))
    expect(total).toBeVisible()
  })

  it('shows each question section on its row, and every step question on the check row', async () => {
    renderAt('/exams/CLF-SAA/path')
    await screen.findByText('12 / 85 correct')
    const row = (name: string) => screen.getByRole('link', { name: `Open ${name}` }).closest('li')!
    expect(row('Single answer questions')).toHaveTextContent('7 / 35 correct')
    expect(row('Multiple answer questions')).toHaveTextContent('3 / 25 correct')
    expect(row('Scenario questions')).toHaveTextContent('1 / 10 correct')
    expect(row('Step check')).toHaveTextContent(/All step questions: 12 \/ 85 correct, \d+ to pass/)
    expect(row('Summary')).not.toHaveTextContent('correct')
  })

  it('lists questions outside every section so the numbers still add up', async () => {
    const step = counted.steps[0]
    vi.mocked(client.getPath).mockResolvedValue({
      ...counted,
      steps: [{ ...step, questions: { total: 2, correct: 1, sections: [{ part: 'other', total: 2, correct: 1 }] } }],
    })
    renderAt('/exams/CLF-SAA/path')
    expect(await screen.findByText('Other questions: 1 / 2 correct')).toBeInTheDocument()
  })
})

describe('Final mix step', () => {
  it('names its only part Final mix', async () => {
    const mix = { ...fresh.steps[0], id: 'step-11', title: 'Final X-vs-Y mix', parts: [{ part: 'check', status: 'todo' as const }] }
    vi.mocked(client.getPath).mockResolvedValue({ ...fresh, steps: [mix], next: { stepId: 'step-11', part: 'check' } })
    renderAt('/exams/CLF-SAA/path')
    expect(await screen.findByRole('link', { name: 'Open Final mix' })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-11/check')
  })
})
