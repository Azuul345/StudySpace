import { expandAcronyms } from '../glossary/expand'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as client from '../api/client'
import { TryIt } from './TryIt'

vi.mock('../api/client', async (orig) => ({
  ...(await orig<typeof client>()),
  getPath: vi.fn(),
  getTopic: vi.fn(),
}))

const tryIt = { title: 'Look around AWS', minutes: 10, steps: ['Sign in', 'Run <code>aws --version</code>'] }

const setup = (data: client.TryItData | null = tryIt, onComplete = vi.fn().mockResolvedValue(undefined)) => {
  vi.mocked(client.getPath).mockResolvedValue({
    steps: [{ id: 'step-1', title: 'Cloud basics', passMarkPercent: 80, parts: [], percent: 0, bestCheckScore: null, complete: false, status: 'open', warnOnContinue: false, topicIds: [7] }],
    overallPercent: 0, next: null,
  })
  vi.mocked(client.getTopic).mockResolvedValue({
    id: 7, slug: 't', name: 'Cloud basics', examCode: 'CLF-SAA', domain: { id: 1, name: 'F' }, questionCount: 3,
    lesson: { summary: 's', keyPoints: [], docLinks: [], tryIt: data },
  })
  render(<TryIt examCode="CLF-SAA" stepId="step-1" part="tryIt" onComplete={onComplete} />)
  return onComplete
}

beforeEach(() => vi.resetAllMocks())

describe('TryIt', () => {
  it('shows title, minutes and unticked steps as plain text', async () => {
    setup()
    expect(await screen.findByRole('heading', { name: expandAcronyms('Look around AWS') })).toBeInTheDocument()
    expect(screen.getByText(/10 min/)).toBeInTheDocument()
    expect(screen.getByLabelText('Run <code>aws --version</code>')).not.toBeChecked()
  })

  it('ticks and unticks steps in local state', async () => {
    setup()
    const box = await screen.findByLabelText('Sign in')
    fireEvent.click(box)
    expect(box).toBeChecked()
    fireEvent.click(box)
    expect(box).not.toBeChecked()
  })

  it('can be skipped without ticking anything', async () => {
    const onComplete = setup()
    fireEvent.click(await screen.findByRole('button', { name: 'Skip' }))
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(true))
  })

  it('completes with Done even with steps unticked', async () => {
    const onComplete = setup()
    fireEvent.click(await screen.findByRole('button', { name: 'Done' }))
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(false))
  })

  it('says so when the step has no try-it, and can still be skipped', async () => {
    const onComplete = setup(null)
    expect(await screen.findByText(/no try it/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }))
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(true))
  })

  it('shows an error when completing fails', async () => {
    setup(tryIt, vi.fn().mockRejectedValue(new client.ApiError(500, 'Boom.')))
    fireEvent.click(await screen.findByRole('button', { name: 'Done' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Boom.')
  })
})
