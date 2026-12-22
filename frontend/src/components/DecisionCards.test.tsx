import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DecisionCards } from './DecisionCards'

const option = (name: string) => ({ name, what: 'w', chooseWhen: 'c', dontChooseWhen: 'd' })

describe('DecisionCards', () => {
  it('keeps a hyphenated name from breaking at its hyphen', () => {
    render(<DecisionCards cards={[{ title: 'Where', chooseWhen: [], options: [option('On-premises'), option('Public cloud')] }]} heading="h3" />)

    expect(screen.getByText('On-premises')).toHaveClass('nobreak')
    expect(screen.getByRole('rowheader', { name: 'On-premises' })).toBeInTheDocument()
    expect(screen.getByRole('rowheader', { name: 'Public cloud' })).toBeInTheDocument()
  })
})
