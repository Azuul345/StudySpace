import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Chapters } from './Chapters'

describe('Chapters', () => {
  const sections = [
    { title: 'Regions', body: 'A Region is a place.', diagram: 'clf-regions-azs' },
    { title: 'Edge', body: 'Edge locations cache.' },
  ]

  it('shows one collapsible chapter per section, the first one open', () => {
    const { container } = render(<Chapters sections={sections} diagrams={['clf-regions-azs']} />)
    const chapters = [...container.querySelectorAll('details')]
    expect(chapters.map((d) => d.querySelector('summary')?.textContent)).toEqual(['Regions', 'Edge'])
    expect(chapters.map((d) => d.open)).toEqual([true, false])
  })

  it('draws a chapter diagram inside its chapter and the others after, each once', () => {
    const { container } = render(<Chapters sections={sections} diagrams={['clf-regions-azs', 'clf-shared-responsibility', 'nope']} />)
    expect(container.querySelectorAll('figure')).toHaveLength(2)
    expect(container.querySelector('details figure')).not.toBeNull()
    expect(screen.getByText('A Region is a place.')).toBeInTheDocument()
  })

  it('shows just the diagrams when the lesson has no chapters', () => {
    const { container } = render(<Chapters diagrams={['clf-regions-azs']} />)
    expect(container.querySelector('details')).toBeNull()
    expect(container.querySelectorAll('figure')).toHaveLength(1)
  })
})
