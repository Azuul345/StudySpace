import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Diagram } from './Diagram'
import { diagramRegistry } from './registry'

// Own file so steps built in parallel do not collide in diagrams.test.tsx.
// Title, description and safe-markup checks there already cover every registry entry.
const step7 = ['clf-elb-types', 'clf-queue-topic-bus', 'sqs-decoupling', 'auto-scaling-target-tracking']

describe('scaling and decoupling diagrams', () => {
  // jsdom cannot measure SVG text, so estimate it at 0.55 em per character.
  it.each(step7)('%s keeps box labels in their boxes and free notes in the picture', (id) => {
    expect(diagramRegistry).toHaveProperty(id)
    const def = diagramRegistry[id]
    const width = Number(def.viewBox.split(' ')[2])
    const { container } = render(<Diagram def={def} />)

    for (const rect of container.querySelectorAll('rect.dg-box')) {
      for (const text of rect.parentElement!.querySelectorAll('text')) {
        const size = text.classList.contains('dg-label') ? 14 : 12
        expect(text.textContent!.length * size * 0.55, text.textContent!).toBeLessThanOrEqual(Number(rect.getAttribute('width')))
      }
    }
    for (const text of container.querySelectorAll('text.dg-sub[text-anchor="start"]')) {
      expect(Number(text.getAttribute('x')) + text.textContent!.length * 12 * 0.55, text.textContent!).toBeLessThanOrEqual(width)
    }
  })
})
