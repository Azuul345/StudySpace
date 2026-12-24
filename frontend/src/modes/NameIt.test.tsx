import { expandAcronyms } from '../glossary/expand'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as client from '../api/client'
import { buildChoices, matchTriggers, mulberry32, NameIt } from './NameIt'

vi.mock('../api/client', async (orig) => ({
  ...(await orig<typeof client>()),
  listFlashcards: vi.fn(),
  reviewFlashcard: vi.fn(),
  getPath: vi.fn(),
  getTopic: vi.fn(),
}))

const cards = [
  { id: 1, term: 'Region', definition: 'A place with several zones.' },
  { id: 2, term: 'Edge location', definition: 'A cache near viewers.' },
  { id: 3, term: 'AWS CLI', definition: 'A command-line tool.' },
  { id: 4, term: 'Hybrid deployment', definition: 'Cloud plus on-premises.' },
]

describe('buildChoices', () => {
  it('returns the right definition plus two others from different cards, shuffled, same for a seed', () => {
    const a = buildChoices(cards, 0, mulberry32(7))
    const b = buildChoices(cards, 0, mulberry32(7))
    expect(a).toEqual(b)
    expect(a.options).toHaveLength(3)
    expect(new Set(a.options).size).toBe(3)
    expect(a.options).toContain(cards[0].definition)
    expect(a.options[a.correctIndex]).toBe(cards[0].definition)
  })
  it('skips distractors that repeat the correct definition and tolerates small decks', () => {
    const dup = [cards[0], { id: 9, term: 'Twin', definition: cards[0].definition }, cards[1]]
    expect(buildChoices(dup, 0, mulberry32(1)).options).toHaveLength(2)
    expect(buildChoices([cards[0]], 0, mulberry32(1)).options).toEqual([cards[0].definition])
  })
})

describe('buildChoices with distractors', () => {
  const withD = [
    { ...cards[0], distractors: ['Wrong A.', 'Wrong B.'] },
    cards[1],
    cards[2],
  ]
  it('uses the card\'s own two distractors instead of other cards\' definitions', () => {
    const r = buildChoices(withD, 0, mulberry32(5))
    expect([...r.options].sort()).toEqual([cards[0].definition, 'Wrong A.', 'Wrong B.'].sort())
    expect(r.options[r.correctIndex]).toBe(cards[0].definition)
  })
  it('falls back to two definitions of other cards when distractors are missing or empty', () => {
    for (const card of [withD[1], { ...cards[1], distractors: [] }]) {
      const r = buildChoices([withD[0], card, cards[2]], 1, mulberry32(5))
      expect([...r.options].sort()).toEqual([cards[1].definition, cards[0].definition, cards[2].definition].sort())
    }
  })
})

describe('matchTriggers', () => {
  const triggers = ['users far away = nearer Region or edge', 'automate from a terminal = AWS CLI', 'cloud plus own servers = hybrid', 'unrelated = nothing']
  it('attaches a trigger to the card whose term sits in its answer part', () => {
    expect(matchTriggers(triggers, cards[0])).toEqual([triggers[0]])
    expect(matchTriggers(triggers, cards[2])).toEqual([triggers[1]])
    expect(matchTriggers(triggers, cards[3])).toEqual([triggers[2]])
    expect(matchTriggers(triggers, cards[1])).toEqual([])
  })
})

const setup = (onComplete = vi.fn().mockResolvedValue(undefined), deck: client.Flashcard[] | object[] = cards.slice(0, 3), part = 'nameIt') => {
  vi.mocked(client.listFlashcards).mockResolvedValue(deck as never)
  vi.mocked(client.reviewFlashcard).mockResolvedValue({})
  vi.mocked(client.getPath).mockResolvedValue({
    steps: [{ id: 'step-1', title: 'S', passMarkPercent: 80, parts: [], percent: 0, bestCheckScore: null, complete: false, status: 'open', warnOnContinue: false, topicIds: [7] }],
    overallPercent: 0, next: null,
  })
  vi.mocked(client.getTopic).mockResolvedValue({
    id: 7, slug: 't', name: 'T', examCode: 'CLF-SAA', domain: { id: 1, name: 'D' }, questionCount: 0,
    lesson: { summary: 's', keyPoints: [], docLinks: [], triggerWords: ['users far away = nearer Region or edge'] },
  })
  render(<NameIt examCode="CLF-SAA" stepId="step-1" part={part} onComplete={onComplete} seed={3} />)
  return onComplete
}

beforeEach(() => vi.resetAllMocks())

describe('NameIt', () => {
  it('shows the term with three descriptions', async () => {
    setup()
    expect(await screen.findByRole('heading', { name: 'Region' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /./ }).filter((b) => b.getAttribute('data-option'))).toHaveLength(3)
    expect(screen.queryByText('users far away = nearer Region or edge')).not.toBeInTheDocument()
  })

  it('shows the trigger words only after a pick', async () => {
    setup()
    await screen.findByRole('heading', { name: 'Region' })
    expect(screen.queryByText('users far away = nearer Region or edge')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: cards[1].definition }))
    expect(screen.getByText('users far away = nearer Region or edge')).toBeInTheDocument()
  })

  it('gives instant feedback, reviews once per card (right=4, wrong=1) and completes after the last card', async () => {
    const onComplete = setup()
    await screen.findByRole('heading', { name: 'Region' })
    await userEvent.click(screen.getByRole('button', { name: cards[0].definition }))
    expect(screen.getByText('Correct.')).toBeInTheDocument()
    expect(client.reviewFlashcard).toHaveBeenCalledWith(1, 4)
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))

    await screen.findByRole('heading', { name: 'Edge location' })
    await userEvent.click(screen.getByRole('button', { name: cards[0].definition }))
    expect(screen.getByText(/Not quite/)).toBeInTheDocument()
    expect(client.reviewFlashcard).toHaveBeenCalledWith(2, 1)
    await userEvent.click(screen.getByRole('button', { name: cards[2].definition }))
    expect(client.reviewFlashcard).toHaveBeenCalledTimes(2)
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))

    await screen.findByRole('heading', { name: expandAcronyms('AWS CLI') })
    expect(onComplete).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: cards[2].definition }))
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }))
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(false))
  })

  it('shows an alert when completing fails', async () => {
    setup(vi.fn().mockRejectedValue(new client.ApiError(500, 'Boom.')))
    for (const c of cards.slice(0, 3)) {
      await screen.findByRole('heading', { name: expandAcronyms(c.term) })
      await userEvent.click(screen.getByRole('button', { name: c.definition }))
      await userEvent.click(screen.getByRole('button', { name: c.id === 3 ? 'Finish' : 'Next' }))
    }
    expect(await screen.findByRole('alert')).toHaveTextContent('Boom.')
  })

  it('says so when the exam has no flashcards', async () => {
    setup()
    vi.mocked(client.listFlashcards).mockResolvedValue([])
    render(<NameIt examCode="X" stepId="step-1" part="nameIt" onComplete={vi.fn()} />)
    expect(await screen.findByText(/no flashcards/i)).toBeInTheDocument()
  })
})

describe('NameIt step cards', () => {
  it('asks the API for the current step\'s cards only', async () => {
    setup()
    await screen.findByRole('heading', { name: 'Region' })
    expect(client.listFlashcards).toHaveBeenCalledWith('CLF-SAA', 'step-1')
  })
  it('shows the card\'s distractors as the wrong options', async () => {
    setup(undefined, [{ ...cards[0], distractors: ['Wrong A.', 'Wrong B.'] }, cards[1]])
    const options = await screen.findAllByRole('button', { name: /Wrong|A place with several zones/ })
    expect(options.map((b) => b.textContent).sort()).toEqual(['A place with several zones.', 'Wrong A.', 'Wrong B.'].sort())
  })
})

describe('NameIt feedback', () => {
  it('marks the right description in words after a wrong pick, not by colour alone', async () => {
    setup()
    await screen.findByRole('heading', { name: 'Region' })
    const wrongText = cards[2].definition
    await userEvent.click(screen.getByRole('button', { name: cards[0].definition }))
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await screen.findByRole('heading', { name: 'Edge location' })
    await userEvent.click(screen.getByRole('button', { name: wrongText }))
    expect(screen.getByRole('button', { name: new RegExp(cards[1].definition) })).toHaveTextContent('Right description')
    expect(screen.getByRole('button', { name: new RegExp(wrongText) })).toHaveTextContent('Your pick')
  })
})

describe('Services part', () => {
  const mixed = [
    { id: 1, term: 'Region', definition: 'A place with several zones.' },
    { id: 5, term: 'Amazon EC2', definition: 'Virtual servers.', deck: 'services', distractors: ['Object storage.', 'Functions.'] },
  ]

  it('Name it leaves the service cards out', async () => {
    setup(undefined, mixed)
    expect(await screen.findByRole('heading', { name: 'Region' })).toBeInTheDocument()
    expect(screen.getByText('Card 1 of 1')).toBeInTheDocument()
  })

  it('the services part shows only the service cards, under its own heading', async () => {
    setup(undefined, mixed, 'services')
    expect(await screen.findByRole('heading', { name: 'Amazon EC2 (Elastic Compute Cloud)' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Services' })).toBeInTheDocument()
    expect(screen.getByText('Card 1 of 1')).toBeInTheDocument()
  })
})
