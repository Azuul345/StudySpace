import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import * as client from '../api/client'
import { Diagram } from './Diagram'
import { diagramRegistry } from './registry'

vi.mock('../api/client', async (orig) => ({ ...(await orig<typeof client>()), getTopic: vi.fn() }))

const topic = (diagrams?: string[]): client.TopicDetail => ({
  id: 7, slug: 'x', name: 'Network', examCode: 'SAA-C03', domain: { id: 1, name: 'Secure' },
  lesson: { summary: 'Summary.', keyPoints: ['Point'], docLinks: ['https://docs.aws.amazon.com/x'], diagrams },
  questionCount: 0,
})

const renderTopic = () => render(<MemoryRouter initialEntries={['/topics/7']}><App /></MemoryRouter>)

beforeEach(() => vi.clearAllMocks())

describe('diagram registry (REQ-VIS-001)', () => {
  it.each(Object.entries(diagramRegistry))('%s has a title, a description and a viewBox', (_id, def) => {
    expect(def.title.length).toBeGreaterThan(5)
    expect(def.description.length).toBeGreaterThan(40)
    expect(def.viewBox).toMatch(/^0 0 \d+ \d+$/)
  })

  it.each(Object.entries(diagramRegistry))('%s renders a named image with no script or foreign content', (_id, def) => {
    const { container } = render(<Diagram def={def} />)

    expect(screen.getByRole('img', { name: def.title })).toBeInTheDocument()
    expect(container.querySelector('script, foreignObject, image, a')).toBeNull()
    expect(container.querySelectorAll('text').length).toBeGreaterThan(2)
  })
})

const step2 = ['clf-identity-access', 'clf-defense-layers', 'clf-data-protection', 'clf-detect-respond']
const step3 = ['clf-vpc-filters', 'clf-hybrid-connectivity', 'clf-vpc-links', 'clf-global-traffic']

describe('box labels', () => {
  // jsdom cannot measure SVG text, so estimate it at 0.55 em per character.
  it.each(['clf-regions-azs', ...step2, ...step3, 'saa-permission-layers'])('%s keeps every box label inside its box', (id) => {
    expect(diagramRegistry).toHaveProperty(id)
    const { container } = render(<Diagram def={diagramRegistry[id]} />)

    for (const rect of container.querySelectorAll('rect.dg-box')) {
      for (const text of rect.parentElement!.querySelectorAll('text')) {
        const size = text.classList.contains('dg-label') ? 14 : 12
        expect(text.textContent!.length * size * 0.55, text.textContent!).toBeLessThanOrEqual(Number(rect.getAttribute('width')))
      }
    }
  })

  it.each([...step2, ...step3, 'saa-permission-layers'])('%s keeps every free note inside the picture', (id) => {
    const def = diagramRegistry[id]
    const width = Number(def.viewBox.split(' ')[2])
    const { container } = render(<Diagram def={def} />)

    for (const text of container.querySelectorAll('text.dg-sub[text-anchor="start"]')) {
      expect(Number(text.getAttribute('x')) + text.textContent!.length * 12 * 0.55, text.textContent!).toBeLessThanOrEqual(width)
    }
  })
})

describe('lesson page diagrams', () => {
  it('draws the diagrams the lesson lists, in order', async () => {
    vi.mocked(client.getTopic).mockResolvedValue(topic(['sqs-decoupling', 'vpc-public-private']))
    renderTopic()

    const images = await screen.findAllByRole('img')
    expect(images.map((i) => i.querySelector('title')?.textContent)).toEqual([
      diagramRegistry['sqs-decoupling'].title,
      diagramRegistry['vpc-public-private'].title,
    ])
  })

  it('skips ids the app does not know and still shows the lesson', async () => {
    vi.mocked(client.getTopic).mockResolvedValue(topic(['not-a-real-diagram']))
    renderTopic()

    expect(await screen.findByText('Summary.')).toBeInTheDocument()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('works for a lesson with no diagrams field', async () => {
    vi.mocked(client.getTopic).mockResolvedValue(topic(undefined))
    renderTopic()

    expect(await screen.findByText('Summary.')).toBeInTheDocument()
    expect(screen.queryByRole('img')).toBeNull()
  })
})