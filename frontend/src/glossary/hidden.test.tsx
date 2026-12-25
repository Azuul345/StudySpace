import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as client from '../api/client'
import { Flashcard } from '../modes/Flashcard'
import { NameIt } from '../modes/NameIt'
import { Session } from '../session/Session'
import { HIDDEN_UNTIL_ANSWERED } from './glossary'

vi.mock('../api/client', async (orig) => ({
  ...(await orig<typeof client>()),
  submitAnswer: vi.fn(),
  listFlashcards: vi.fn(),
  reviewFlashcard: vi.fn(),
  getPath: vi.fn(),
}))
afterEach(() => vi.clearAllMocks())

const HELD = 'compute-079'
const base = { difficulty: 1, tags: [], topicId: 1, scenario: null, options: null, pairs: null, steps: null }
const attempt = (q: client.Question): client.Attempt => ({
  attemptId: 10, form: 'drill', startedAt: '2026-10-23T12:00:00Z', timeLimitSeconds: null, questions: [q],
})
const submit = () => userEvent.click(screen.getByRole('button', { name: /submit answer/i }))

describe('acronym meanings are held back until answered', () => {
  it('shows a held question as written, then expands it once answered', async () => {
    vi.mocked(client.submitAnswer).mockResolvedValue({ questionId: 1, isCorrect: true, needsConfirmation: false, explanation: '', correct: { selected: ['a'] } })
    render(<Session attempt={attempt({ ...base, id: 1, ref: HELD, type: 'mcq', mnemonic: 'ECS runs it', prompt: 'Which AWS service?', options: [{ id: 'a', text: 'Amazon ECS' }] })} />)
    expect(screen.getByText('Which AWS service?')).toBeInTheDocument()
    expect(screen.getByText('ECS runs it')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Amazon ECS' }))
    await submit()
    await screen.findByRole('status')
    expect(screen.getByText('Which AWS (Amazon Web Services) service?')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Amazon ECS \(Elastic Container Service\)/ })).toBeInTheDocument()
    expect(screen.getByText('ECS (Elastic Container Service) runs it')).toBeInTheDocument()
  })

  it('does the same for a matching question', async () => {
    vi.mocked(client.submitAnswer).mockResolvedValue({ questionId: 1, isCorrect: true, needsConfirmation: false, explanation: '', correct: { pairs: [{ left: 'VPC', right: 'A network' }] } })
    render(<Session attempt={attempt({ ...base, id: 1, ref: 'networking-049', type: 'matching', prompt: 'Match each term.', pairs: { lefts: ['VPC'], rights: ['A network'] } })} />)
    expect(screen.getByText('VPC')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByRole('combobox'), 'A network')
    await submit()
    await screen.findByRole('status')
    expect(screen.getByText('VPC (Virtual Private Cloud)')).toBeInTheDocument()
  })

  it('holds back a Name it card until a description is picked', async () => {
    vi.mocked(client.getPath).mockResolvedValue({ steps: [], overallPercent: 0, next: null })
    vi.mocked(client.reviewFlashcard).mockResolvedValue({})
    vi.mocked(client.listFlashcards).mockResolvedValue([
      { id: 1, ref: 'svc-s3', term: 'Amazon S3', definition: 'Object storage in AWS.', distractors: ['A VM.', 'A VPN.'], deck: 'services' },
    ])
    render(<MemoryRouter><NameIt examCode="CLF-SAA" stepId="step-1" part="services" onComplete={async () => {}} /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Amazon S3' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Object storage in AWS.' }))
    expect(screen.getByRole('heading', { name: 'Amazon S3 (Simple Storage Service)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Object storage in AWS \(Amazon Web Services\)\./ })).toBeInTheDocument()
  })

  it('holds back a flashcard until its answer is shown', async () => {
    render(<Flashcard card={{ id: 1, ref: 'svc-s3', term: 'Amazon S3', definition: 'Objects in AWS.', isNew: true }} onRate={() => {}} />)
    expect(screen.getByRole('heading', { name: 'Amazon S3' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Show answer' }))
    expect(screen.getByRole('heading', { name: 'Amazon S3 (Simple Storage Service)' })).toBeInTheDocument()
    expect(screen.getByText('Objects in AWS (Amazon Web Services).')).toBeInTheDocument()
  })

  it('expands every other item straight away', () => {
    render(<Flashcard card={{ id: 2, ref: 'fc-001', term: 'VPC', definition: '', isNew: true }} onRate={() => {}} />)
    expect(screen.getByRole('heading', { name: 'VPC (Virtual Private Cloud)' })).toBeInTheDocument()
  })

  it('names only items the pack has, of a kind that can hold back', () => {
    type Item = { id: string; type?: string }
    const files = import.meta.glob<{ questions?: Item[]; cards?: Item[] }>('../../../content/aws/{clf-saa-foundations,saa-c03-path}/*/**/*.json', { eager: true, import: 'default' })
    const kinds = new Map(Object.values(files).flatMap((f) => [...(f.questions ?? []), ...(f.cards ?? [])]).map((i) => [i.id, i.type ?? 'card']))
    const unusable = [...HIDDEN_UNTIL_ANSWERED].filter((id) => !['card', 'mcq', 'multi', 'scenario', 'matching'].includes(kinds.get(id) ?? 'missing'))
    expect(HIDDEN_UNTIL_ANSWERED.size).toBe(110)
    // Found by the second review of all four steps; compute-071 gives the same clue without any meaning.
    expect(['cloud-basics-global-infra-033', 'cloud-basics-global-infra-054', 'cloud-basics-global-infra-062', 'cloud-basics-global-infra-072', 'cloud-basics-global-infra-074', 'identity-and-security-021', 'networking-011', 'networking-020', 'fc-011', 'svc-iam', 'fc-s02-07', 'fc-s02-12', 'fc-s03-08'].filter((id) => !HIDDEN_UNTIL_ANSWERED.has(id))).toEqual([])
    expect(HIDDEN_UNTIL_ANSWERED.has('compute-071')).toBe(false)
    expect(unusable).toEqual([])
  })
})
