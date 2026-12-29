import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { Chapters } from '../components/Chapters'
import { AreaTable } from './AreaTable'

describe('AreaTable', () => {
  it('lists answered areas weakest first and links a weak one to its summary chapter', () => {
    render(
      <MemoryRouter>
        <AreaTable
          examCode="CLF-SAA"
          stepId="step-1"
          passMark={80}
          areas={[
            { area: 'Regions', total: 4, answered: 4, correct: 4 },
            { area: 'Spot design', total: 5, answered: 3, correct: 1 },
            { area: 'Untouched', total: 2, answered: 0, correct: 0 },
          ]}
        />
      </MemoryRouter>,
    )
    const rows = screen.getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getAllByRole('cell')[0].textContent)).toEqual(['Spot design', 'Regions'])
    expect(rows[0]).toHaveTextContent('1 of 3 (2 not tried)')
    expect(screen.getByRole('link', { name: 'Study Spot design' })).toHaveAttribute('href', '/exams/CLF-SAA/path/step-1/summary?area=Spot%20design')
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })
})

describe('Chapters focus', () => {
  const sections = [
    { title: 'One', body: 'a', areas: ['First'] },
    { title: 'Two', body: 'b', areas: ['Second', 'Both'] },
    { title: 'Three', body: 'c', areas: ['Both'] },
  ]

  it.each([
    ['Second', [false, true, false]],
    ['Both', [false, true, true]],
    ['Unknown', [true, false, false]],
  ])('opens the chapter covering %s', (focus, open) => {
    const { container } = render(<Chapters sections={sections} focus={focus} />)
    expect([...container.querySelectorAll('details')].map((d) => d.open)).toEqual(open)
  })
})
