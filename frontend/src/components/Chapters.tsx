import type { Lesson } from '../api/client'
import { Diagram } from '../diagrams/Diagram'
import { diagramRegistry } from '../diagrams/registry'
import { expandAcronyms as x } from '../glossary/expand'
import { Markdown } from './Markdown'

function drawing(id: string | null | undefined) {
  return id && diagramRegistry[id] ? <Diagram key={id} def={diagramRegistry[id]} /> : null
}

const show = (el: HTMLElement | null) => el?.scrollIntoView?.({ block: 'start' })

/// A lesson's chapters, each with its own diagram, then the diagrams no chapter claims.
/// `focus` is a study area: the first chapter that covers it opens and is scrolled to.
export function Chapters({ sections = [], diagrams = [], focus }: { sections?: Lesson['sections']; diagrams?: string[]; focus?: string | null }) {
  const placed = new Set(sections.map((s) => s.diagram))
  const wanted = focus ? sections.findIndex((s) => s.areas?.includes(focus)) : -1
  return (
    <>
      {sections.map((s, i) => (
        <details key={s.title} className="chapter" open={i === Math.max(wanted, 0)} ref={i === wanted ? show : undefined}>
          <summary>{x(s.title)}</summary>
          <Markdown source={s.body} />
          {drawing(s.diagram)}
        </details>
      ))}
      {diagrams.filter((id) => !placed.has(id)).map(drawing)}
    </>
  )
}
