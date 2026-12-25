import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Diagram } from '../diagrams/Diagram'
import { diagramRegistry } from '../diagrams/registry'
import { unknownAcronyms } from './expand'

// Every version of the guided-path packs, so a new step or version cannot skip the glossary.
const packs = import.meta.glob<unknown>('../../../content/aws/{clf-saa-foundations,saa-c03-path}/*/**/*.json', { eager: true, import: 'default' })

/// Fields no screen shows. Everything else is checked, so a new field is covered without touching this test.
const HIDDEN = new Set(['id', 'topicId', 'topicIds', 'domainId', 'scenarioId', 'packId', 'sources', 'url', 'docLinks', 'urlChecked'])

function strings(value: unknown, key: string, out: [string, string][], diagrams: Set<string>) {
  if (typeof value === 'string') out.push([key, value])
  else if (Array.isArray(value)) {
    if (key === 'diagrams') value.forEach((id) => diagrams.add(String(id)))
    else value.forEach((v) => strings(v, key, out, diagrams))
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) if (!HIDDEN.has(k)) strings(v, k, out, diagrams)
  }
}

const diagramIds = new Set<string>()
const texts = Object.entries(packs).flatMap(([file, json]) => {
  const found: [string, string][] = []
  strings(json, '', found, diagramIds)
  // Of the verification file only a caveat is ever shown.
  const shown = file.endsWith('verification.json') ? found.filter(([k]) => k === 'caveat') : found
  return shown.map(([, text]) => ({ where: file.split('content/aws/')[1], text }))
})

describe('glossary covers the guided path', () => {
  it('finds the pack content', () => {
    expect(texts.length).toBeGreaterThan(1000)
    expect(diagramIds.size).toBeGreaterThan(5)
  })

  it('knows every acronym in the content', () => {
    const missing = texts.flatMap((t) => unknownAcronyms(t.text).map((word) => `${word} (${t.where})`))
    expect([...new Set(missing)]).toEqual([])
  })

  it('knows every acronym in the diagrams the content uses', () => {
    const missing = [...diagramIds].flatMap((id) => {
      const def = diagramRegistry[id]
      const doc = new DOMParser().parseFromString(renderToStaticMarkup(<Diagram def={def} />), 'text/html')
      const labels = [...doc.querySelectorAll('text, title, desc')].map((e) => e.textContent ?? '')
      return labels.flatMap(unknownAcronyms).map((word) => `${word} (${id})`)
    })
    expect([...new Set(missing)]).toEqual([])
  })
})
