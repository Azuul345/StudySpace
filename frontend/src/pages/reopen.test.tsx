import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as client from '../api/client'
import { PathPage } from './PathPage'

vi.mock('../api/client', async (orig) => ({ ...(await orig<typeof client>()), getPath: vi.fn(), completePart: vi.fn() }))

const names = ['summary', 'nameIt', 'single', 'multi', 'scenario', 'decisionCard', 'check', 'tryIt']
const path = {
  steps: [{
    id: 'step-1', title: 'Cloud basics', passMarkPercent: 80, percent: 75, bestCheckScore: null, complete: false, status: 'open', warnOnContinue: false, topicIds: [],
    parts: names.map((part, i) => ({ part, status: i < 6 ? 'done' : 'todo' })),
  }],
  overallPercent: 10, next: { stepId: 'step-1', part: 'check' },
} as unknown as client.PathData

beforeEach(() => vi.mocked(client.getPath).mockResolvedValue(path))

describe('reopening parts', () => {
  const go = () => render(<MemoryRouter initialEntries={['/exams/CLF-SAA/path']}><Routes><Route path="/exams/:code/path" element={<PathPage />} /></Routes></MemoryRouter>)

  it('links every part, done or not, including the decision card', async () => {
    go()
    await screen.findByRole('heading', { name: 'Cloud basics' })
    const row = screen.getByText(/Decision card/).closest('li')!
    expect(within(row).getByRole('link', { name: /Review/ })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/decisionCard')
    const single = screen.getByText(/Single answer/).closest('li')!
    expect(within(single).getByRole('link', { name: /Repeat/ })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/single')
    const check = screen.getByText(/Step check/).closest('li')!
    expect(within(check).getByRole('link', { name: /Open/ })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/check')
    expect(screen.getAllByRole('link', { name: /^(Open|Review|Repeat) (?!weak)/ })).toHaveLength(8)
  })

  it('makes Continue a primary button', async () => {
    go()
    expect(await screen.findByRole('link', { name: 'Continue' })).toHaveClass('btn', 'btn-primary')
  })
})
