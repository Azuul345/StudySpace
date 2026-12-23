import { expandAcronyms as x } from '../glossary/expand'
import { useId } from 'react'
import type { DecisionCardData } from '../api/client'

const COLUMNS = ['Name', 'What it is', 'Choose it when', "Don't choose it when"] as const

/// A browser may break a line after a hyphen ("On-" / "premises"); keep each hyphenated word of a name in one piece.
const wholeWords = (name: string) =>
  name.split(/([^\s-]+(?:-[^\s-]+)+)/).map((piece, i) => (i % 2 ? <span key={i} className="nobreak">{piece}</span> : piece))

function CardView({ card, heading: Heading }: { card: DecisionCardData; heading: 'h3' | 'h4' }) {
  const titleId = useId()
  return (
    <section className="decision-card">
      <Heading id={titleId}>{x(card.title)}</Heading>
      {card.purpose && <p className="muted">{x(card.purpose)}</p>}
      {card.options?.length ? (
        <table aria-labelledby={titleId}>
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c} scope="col">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {card.options.map((o, i) => (
              <tr key={i}>
                <th scope="row">{wholeWords(x(o.name))}</th>
                {[o.what, o.chooseWhen, o.dontChooseWhen].map((text, j) => (
                  <td key={j} data-label={COLUMNS[j + 1]}>{x(text)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <ul>
          {card.chooseWhen.map((line, i) => (
            <li key={i}>{x(line)}</li>
          ))}
        </ul>
      )}
    </section>
  )
}

/// A step's decision cards, used by the card part and by weak spots. Plain text only.
export function DecisionCards({ cards, heading }: { cards: DecisionCardData[]; heading: 'h3' | 'h4' }) {
  return (
    <>
      {cards.map((card, i) => (
        <CardView key={i} card={card} heading={heading} />
      ))}
    </>
  )
}
