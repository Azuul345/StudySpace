import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import type { AttemptSummary, Question } from '../api/client'
import { CheckAreas } from './CheckAreas'

const q = (id: number, area?: string) => ({ id, tags: area ? [area, 'detail'] : [] }) as unknown as Question
const summary = (correct: boolean[]) =>
  ({ results: correct.map((isCorrect, i) => ({ questionId: i + 1, isCorrect })) }) as AttemptSummary

const show = (questions: Question[], correct: boolean[]) =>
  render(<MemoryRouter><CheckAreas examCode="CLF-SAA" stepId="step-1" passMark={80} questions={questions} summary={summary(correct)} /></MemoryRouter>)

describe('CheckAreas', () => {
  it('counts right answers per area, weakest first, and names the weak ones in text', () => {
    show([q(1, 'Regions'), q(2, 'Regions'), q(3, 'Sharing'), q(4, 'Sharing'), q(5, 'Sharing')], [true, true, true, false, false])
    const rows = screen.getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getAllByRole('cell').map((c) => c.textContent))).toEqual([
      ['Sharing', '1 of 3', 'Study more'],
      ['Regions', '2 of 2', 'Good'],
    ])
    expect(screen.getByRole('link', { name: 'Summary' })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/summary')
    expect(screen.getByRole('link', { name: 'Decision card' })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/decisionCard')
    expect(screen.getByRole('link', { name: 'Review weak spots' })).toHaveAttribute('href', '/exams/CLF-SAA/weak-spots')
  })

  it('groups the final mix by step and links only to weak spots', () => {
    const steps = [{ title: 'Networking', topicIds: [7] }, { title: 'Storage', topicIds: [8] }]
    const at = (id: number, topicId: number) => ({ id, topicId, tags: ['Detail'] }) as unknown as Question
    render(<MemoryRouter><CheckAreas examCode="CLF-SAA" stepId="step-11" passMark={80} steps={steps} questions={[at(1, 7), at(2, 8), at(3, 8)]} summary={summary([true, false, true])} /></MemoryRouter>)
    const rows = screen.getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getAllByRole('cell').map((c) => c.textContent))).toEqual([
      ['Storage', '1 of 2', 'Study more'],
      ['Networking', '1 of 1', 'Good'],
    ])
    expect(screen.queryByRole('link', { name: 'Summary' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Decision card' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Review weak spots' })).toBeInTheDocument()
  })

  it('shows nothing when the questions have no area', () => {
    const { container } = show([q(1)], [false])
    expect(container).toBeEmptyDOMElement()
  })
})
