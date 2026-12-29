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
/// `focus` is a study area: every chapter that covers it opens, and the first of them is scrolled to.
export function Chapters({ sections = [], diagrams = [], focus }: { sections?: Lesson['sections']; diagrams?: string[]; focus?: string | null }) {
  const placed = new Set(sections.map((s) => s.diagram))
  const covers = sections.map((s) => !!focus && !!s.areas?.includes(focus))
  const first = covers.indexOf(true)
  return (
    <>
      {sections.map((s, i) => (
        <details key={s.title} className="chapter" open={first < 0 ? i === 0 : covers[i]} ref={i === first ? show : undefined}>
          <summary>{x(s.title)}</summary>
          <Markdown source={s.body} />
          {drawing(s.diagram)}
        </details>
      ))}
      {diagrams.filter((id) => !placed.has(id)).map(drawing)}
    </>
  )
}
