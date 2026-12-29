import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as client from '../api/client'
import { splitSummary, StepSummary } from './StepSummary'

vi.mock('../api/client', async (orig) => ({
  ...(await orig<typeof client>()),
  getPath: vi.fn(),
  getTopic: vi.fn(),
}))

const labelled =
  'Professional: A Region is a location.\n\nSimple: A Region is a place.\n\nMnemonic: Region is the city.'

const topic = (lesson: Partial<client.Lesson>): client.TopicDetail => ({
  id: 7, slug: 't', name: 'Cloud basics', examCode: 'CLF-SAA', domain: { id: 1, name: 'Foundations' }, questionCount: 3,
  lesson: { summary: labelled, keyPoints: [], docLinks: [], diagrams: ['clf-regions-azs', 'nope'], story: 'Chapter 1: PhotoNest.', triggerWords: ['global', 'low latency'], ...lesson },
})

const path = (topicIds: number[]): client.PathData => ({
  steps: [{ id: 'step-1', title: 'Cloud basics', passMarkPercent: 80, parts: [], percent: 0, bestCheckScore: null, complete: false, status: 'open', warnOnContinue: false, topicIds }],
  overallPercent: 0, next: null,
})

const setup = (lesson: Partial<client.Lesson> = {}, onComplete = vi.fn().mockResolvedValue(undefined)) => {
  vi.mocked(client.getPath).mockResolvedValue(path([7]))
  vi.mocked(client.getTopic).mockResolvedValue(topic(lesson))
  render(<StepSummary examCode="CLF-SAA" stepId="step-1" part="summary" onComplete={onComplete} />, { wrapper: MemoryRouter })
  return onComplete
}

beforeEach(() => {
  localStorage.clear()
  vi.resetAllMocks()
})

describe('splitSummary', () => {
  it('splits labelled paragraphs', () => {
    expect(splitSummary({ summary: labelled })).toEqual({
      professional: 'A Region is a location.', simple: 'A Region is a place.', mnemonic: 'Region is the city.',
    })
  })
  it('prefers the schema fields when the pack fills them', () => {
    expect(splitSummary({ summary: 'Plain.', simpleSummary: 'Easy.', mnemonic: 'Hook.' })).toEqual({
      professional: 'Plain.', simple: 'Easy.', mnemonic: 'Hook.',
    })
  })
  it('keeps an unlabelled summary as it is', () => {
    expect(splitSummary({ summary: 'Just text.' })).toEqual({ professional: 'Just text.', simple: null, mnemonic: null })
  })
})

describe('StepSummary', () => {
  it('shows the professional text, story, trigger words, mnemonic and known diagrams only', async () => {
    setup()
    expect(await screen.findByText('A Region is a location.')).toBeInTheDocument()
    expect(screen.queryByText(/A Region is a place/)).not.toBeInTheDocument()
    expect(screen.getByText('Region is the city.')).toBeInTheDocument()
    expect(screen.getByText('Chapter 1: PhotoNest.')).toBeInTheDocument()
    expect(screen.getByText('low latency')).toBeInTheDocument()
    expect(screen.getAllByRole('img')).toHaveLength(1)
  })

  it('switches to the simple text', async () => {
    setup()
    await screen.findByText('A Region is a location.')
    fireEvent.click(screen.getByRole('button', { name: 'Simple' }))
    expect(screen.getByText('A Region is a place.')).toBeInTheDocument()
    expect(screen.queryByText('A Region is a location.')).not.toBeInTheDocument()
  })

  it('hides the switch when there is no simple text', async () => {
    setup({ summary: 'Just text.' })
    expect(await screen.findByText('Just text.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Simple' })).not.toBeInTheDocument()
  })

  it('omits story and trigger words when the pack has none', async () => {
    setup({ story: '', triggerWords: [] })
    await screen.findByText('A Region is a location.')
    expect(screen.queryByRole('heading', { name: /story/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /trigger/i })).not.toBeInTheDocument()
  })

  it('completes the part with Done', async () => {
    const onComplete = setup()
    fireEvent.click(await screen.findByRole('button', { name: 'Done' }))
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(false))
  })

  it('shows an error when completing fails', async () => {
    setup({}, vi.fn().mockRejectedValue(new client.ApiError(500, 'Boom.')))
    fireEvent.click(await screen.findByRole('button', { name: 'Done' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Boom.')
  })

  it('says so when the step has no lesson', async () => {
    vi.mocked(client.getPath).mockResolvedValue(path([]))
    render(<StepSummary examCode="CLF-SAA" stepId="step-1" part="summary" onComplete={vi.fn()} />, { wrapper: MemoryRouter })
    expect(await screen.findByText(/no summary/i)).toBeInTheDocument()
  })
})
