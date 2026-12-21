import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as client from '../api/client'
import { DecisionCard } from './DecisionCard'

vi.mock('../api/client', async (orig) => ({
  ...(await orig<typeof client>()),
  getPath: vi.fn(),
  getTopic: vi.fn(),
}))

const topic = (decisionCards?: client.DecisionCardData[]): client.TopicDetail => ({
  id: 7, slug: 't', name: 'Cloud basics', examCode: 'CLF-SAA', domain: { id: 1, name: 'F' }, questionCount: 3,
  lesson: { summary: 's', keyPoints: [], docLinks: [], decisionCards },
})

const setup = (cards?: client.DecisionCardData[], onComplete = vi.fn().mockResolvedValue(undefined)) => {
  vi.mocked(client.getPath).mockResolvedValue({
    steps: [{ id: 'step-1', title: 'Cloud basics', passMarkPercent: 80, parts: [], percent: 0, bestCheckScore: null, complete: false, status: 'open', warnOnContinue: false, topicIds: [7] }],
    overallPercent: 0, next: null,
  })
  vi.mocked(client.getTopic).mockResolvedValue(topic(cards))
  render(<DecisionCard examCode="CLF-SAA" stepId="step-1" part="decisionCard" onComplete={onComplete} />)
  return onComplete
}

beforeEach(() => vi.resetAllMocks())

describe('DecisionCard', () => {
  it('lists each choose-when line under its card title as plain text', async () => {
    setup([{ title: 'Region vs AZ', chooseWhen: ['Choose a Region when X.', '<b>Choose</b> an AZ when Y.'] }])
    expect(await screen.findByRole('heading', { name: 'Region vs AZ' })).toBeInTheDocument()
    expect(screen.getByText('Choose a Region when X.')).toBeInTheDocument()
    expect(screen.getByText('<b>Choose</b> an AZ when Y.')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('says so when the step has no decision card, and still completes', async () => {
    const onComplete = setup([])
    expect(await screen.findByText(/no decision card/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(false))
  })

  it('completes with Done', async () => {
    const onComplete = setup([{ title: 'T', chooseWhen: ['a'] }])
    fireEvent.click(await screen.findByRole('button', { name: 'Done' }))
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(false))
  })

  it('shows an error when completing fails', async () => {
    setup([{ title: 'T', chooseWhen: ['a'] }], vi.fn().mockRejectedValue(new client.ApiError(500, 'Boom.')))
    fireEvent.click(await screen.findByRole('button', { name: 'Done' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Boom.')
  })
})
