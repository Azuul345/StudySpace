import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
    expect(await screen.findByRole('heading', { name: 'Region vs AZ (Availability Zone)' })).toBeInTheDocument()
    expect(screen.getByText('Choose a Region when X.')).toBeInTheDocument()
    expect(screen.getByText('<b>Choose</b> an AZ (Availability Zone) when Y.')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('shows a comparison card as its purpose and a table, not the list', async () => {
    setup([{
      title: 'Region vs AZ', chooseWhen: ['old line'], id: 'cmp-infra', purpose: 'What each piece is for.',
      options: [
        { name: 'Region', what: 'A location.', chooseWhen: 'Data must live there.', dontChooseWhen: 'One zone failing is the worry.' },
        { name: 'Availability Zone', what: 'Data centers.', chooseWhen: 'Redundancy.', dontChooseWhen: 'A Region fails.' },
      ],
    }])
    const table = await screen.findByRole('table', { name: 'Region vs AZ (Availability Zone)' })
    expect(screen.getByText('What each piece is for.')).toBeInTheDocument()
    expect(within(table).getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Name', 'What it is', 'Choose it when', "Don't choose it when"])
    expect(within(table).getByRole('rowheader', { name: 'Availability Zone' })).toBeInTheDocument()
    expect(within(table).getByRole('cell', { name: 'One zone failing is the worry.' })).toHaveAttribute('data-label', "Don't choose it when")
    expect(screen.queryByText('old line')).toBeNull()
  })

  it('keeps the list for a card the server sends with null options', async () => {
    setup([{ title: 'Old', chooseWhen: ['a'], id: null, purpose: null, options: null }])
    expect(await screen.findByRole('listitem')).toHaveTextContent('a')
    expect(screen.queryByRole('table')).toBeNull()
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
