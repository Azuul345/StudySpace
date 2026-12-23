import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as client from '../api/client'
import { DecisionCards } from '../components/DecisionCards'
import { Markdown } from '../components/Markdown'
import { Diagram } from '../diagrams/Diagram'
import { Session } from '../session/Session'

vi.mock('../api/client', async (orig) => ({ ...(await orig<typeof client>()), submitAnswer: vi.fn() }))
afterEach(() => vi.clearAllMocks())

const base = { difficulty: 1, tags: [], topicId: 1, scenario: null, options: null, pairs: null, steps: null }
const attempt = (q: client.Question): client.Attempt => ({
  attemptId: 10, form: 'drill', startedAt: '2026-10-23T12:00:00Z', timeLimitSeconds: null, questions: [q],
})
const graded = (correct: unknown, explanation: string) =>
  vi.mocked(client.submitAnswer).mockResolvedValue({ questionId: 1, isCorrect: false, needsConfirmation: false, explanation, correct })

describe('acronyms on screen', () => {
  it('expands prompt, options and feedback while the quoted-option matching keeps working', async () => {
    graded({ selected: ['a'] }, 'A VPC is private.\n"Use an EC2 host" is wrong: that is a server.')
    render(<Session attempt={attempt({ ...base, id: 1, type: 'mcq', prompt: 'Which isolates a network for IT?', options: [{ id: 'a', text: 'A VPC' }, { id: 'b', text: 'Use an EC2 host' }] })} />)
    expect(screen.getByText('Which isolates a network for IT (Information Technology)?')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Use an EC2 (Elastic Compute Cloud) host' }))
    await userEvent.click(screen.getByRole('button', { name: /submit answer/i }))
    const box = await screen.findByRole('status')
    expect(box).toHaveTextContent('Why your pick is wrong"Use an EC2 (Elastic Compute Cloud) host" is wrong')
    expect(box).toHaveTextContent('Correct answerA VPC (Virtual Private Cloud)')
    expect(box).toHaveTextContent('A VPC (Virtual Private Cloud) is private.')
  })

  it('shows matching choices expanded but sends the pack text', async () => {
    graded({ pairs: [{ left: 'IAM', right: 'Users in a VPC' }] }, '')
    render(<Session attempt={attempt({ ...base, id: 1, type: 'matching', prompt: 'Match', pairs: { lefts: ['IAM'], rights: ['Users in a VPC'] } })} />)
    await userEvent.selectOptions(screen.getByRole('combobox'), screen.getByRole('option', { name: 'Users in a VPC (Virtual Private Cloud)' }))
    await userEvent.click(screen.getByRole('button', { name: /submit answer/i }))
    expect(client.submitAnswer).toHaveBeenCalledWith(10, 1, { pairs: [{ left: 'IAM', right: 'Users in a VPC' }] })
    await screen.findByRole('status')
    expect(screen.getByText('IAM (Identity and Access Management)')).toBeInTheDocument()
  })

  it('expands lesson Markdown, but not code', () => {
    const { container } = render(<Markdown source={'Use **IAM** roles with `aws s3 ls VPC`.'} />)
    expect(container).toHaveTextContent('Use IAM (Identity and Access Management) roles with aws s3 ls VPC.')
  })

  it('expands decision cards', () => {
    render(<DecisionCards heading="h3" cards={[{ title: 'Which VPC link', chooseWhen: ['A VPN is enough'] }]} />)
    expect(screen.getByRole('heading', { name: 'Which VPC (Virtual Private Cloud) link' })).toBeInTheDocument()
    expect(screen.getByRole('listitem')).toHaveTextContent('A VPN (Virtual Private Network) is enough')
  })

  it('lists the acronyms of a diagram under it', () => {
    const def = { title: 'Links', description: 'Two VPCs.', viewBox: '0 0 10 10', Body: () => <><text>VPC A</text><text>VPN</text></> }
    const { container } = render(<Diagram def={def} />)
    expect(screen.getByText('Two VPCs (Virtual Private Clouds).', { exact: false })).toBeInTheDocument()
    expect([...container.querySelectorAll('.diagram-acronyms li')].map((li) => li.textContent)).toEqual([
      'VPC (Virtual Private Cloud)',
      'VPN (Virtual Private Network)',
    ])
  })
})
