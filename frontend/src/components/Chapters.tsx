import type { Lesson } from '../api/client'
import { Diagram } from '../diagrams/Diagram'
import { diagramRegistry } from '../diagrams/registry'
import { expandAcronyms as x } from '../glossary/expand'
import { Markdown } from './Markdown'

function drawing(id: string | null | undefined) {
  return id && diagramRegistry[id] ? <Diagram key={id} def={diagramRegistry[id]} /> : null
}

/// A lesson's chapters, each with its own diagram, then the diagrams no chapter claims.
export function Chapters({ sections = [], diagrams = [] }: { sections?: Lesson['sections']; diagrams?: string[] }) {
  const placed = new Set(sections.map((s) => s.diagram))
  return (
    <>
      {sections.map((s, i) => (
        <details key={s.title} className="chapter" open={i === 0}>
          <summary>{x(s.title)}</summary>
          <Markdown source={s.body} />
          {drawing(s.diagram)}
        </details>
      ))}
      {diagrams.filter((id) => !placed.has(id)).map(drawing)}
    </>
  )
}
