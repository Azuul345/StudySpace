import { expanderFor } from '../glossary/expand'
import { useCallback, useMemo, useState } from 'react'
import { ApiError, getPath, getTopic, listFlashcards, reviewFlashcard } from '../api/client'
import { Async } from '../components/Async'
import { useLoad } from '../components/useLoad'
import type { PartProps } from '../pages/PathPage'

export type Card = { id: number; ref?: string; term: string; definition: string; distractors?: string[] }

/// Small seedable generator so tests can fix the shuffle.
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(items: T[], rng: () => number) {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/// The card's definition plus its own two distractors; with none, two definitions of other cards. Shuffled.
export function buildChoices(cards: Card[], index: number, rng: () => number) {
  const correct = cards[index].definition
  const own = [...new Set(cards[index].distractors ?? [])].filter((d) => d !== correct)
  const others =
    own.length >= 2
      ? own.slice(0, 2)
      : shuffle(
          [...new Set(cards.filter((_, i) => i !== index).map((c) => c.definition))].filter((d) => d !== correct),
          rng,
        ).slice(0, 2)
  const options = shuffle([correct, ...others], rng)
  return { options, correctIndex: options.indexOf(correct) }
}

/// Trigger words read "cue = answer". A trigger belongs to the card whose term overlaps its answer part.
export function matchTriggers(triggers: string[], card: Pick<Card, 'term'>) {
  const term = card.term.toLowerCase()
  return triggers.filter((t) => {
    const answer = (t.includes('=') ? t.slice(t.lastIndexOf('=') + 1) : t).trim().toLowerCase()
    return answer !== '' && (answer.includes(term) || term.includes(answer))
  })
}

// SM-2 qualities, the same scale the Flashcard mode uses: Good = 4, Again = 1.
const RIGHT = 4
const WRONG = 1

/// Told how a finished round went: the cards answered wrong, out of how many.
type OnScore = (missed: Card[], total: number) => void

function Deck({ cards, triggers, seed, onComplete, onScore }: { cards: Card[]; triggers: string[]; seed?: number; onComplete: PartProps['onComplete']; onScore?: OnScore }) {
  const [missed, setMissed] = useState<Card[]>([])
  const [rng] = useState(() => mulberry32(seed ?? Math.floor(Math.random() * 2 ** 32)))
  const choices = useMemo(() => cards.map((_, i) => buildChoices(cards, i, rng)), [cards, rng])
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const card = cards[index]
  const { options, correctIndex } = choices[index]
  const last = index === cards.length - 1
  const cues = matchTriggers(triggers, card)
  const x = expanderFor(card.ref, picked !== null)

  const pick = async (i: number) => {
    if (picked !== null) return
    setPicked(i)
    setError(null)
    if (i !== correctIndex) setMissed((m) => [...m, card])
    try {
      await reviewFlashcard(card.id, i === correctIndex ? RIGHT : WRONG)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.')
    }
  }

  const next = async () => {
    setError(null)
    if (!last) {
      setIndex(index + 1)
      setPicked(null)
      return
    }
    onScore?.(missed, cards.length)
    try {
      await onComplete(false)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.')
    }
  }

  return (
    <>
      <p className="progress">Card {index + 1} of {cards.length}</p>
      <article className="flashcard">
        <h3>{x(card.term)}</h3>
        {picked !== null && cues.length > 0 && (
          <ul className="trigger-words">
            {cues.map((c) => <li key={c} className="pill">{x(c)}</li>)}
          </ul>
        )}
        <div className="options">
          {options.map((text, i) => (
            <button
              key={text}
              type="button"
              data-option="true"
              disabled={picked !== null}
              aria-pressed={picked === i}
              className={picked === null ? undefined : i === correctIndex ? 'correct' : picked === i ? 'wrong' : undefined}
              onClick={() => void pick(i)}
            >
              {picked !== null && i === correctIndex && <strong className="tag">✓ Right description</strong>}
              {picked !== null && i !== correctIndex && picked === i && <strong className="tag">✗ Your pick</strong>}
              <span>{x(text)}</span>
            </button>
          ))}
        </div>
        {picked !== null && (
          <p role="status">{picked === correctIndex ? 'Correct.' : 'Not quite. The right description is highlighted.'}</p>
        )}
      </article>
      {error && <p role="alert" className="error">{error}</p>}
      {picked !== null && (
        <div className="forward">
          <button type="button" onClick={() => void next()}>{last ? 'Finish' : 'Next'}</button>
        </div>
      )}
    </>
  )
}

/// The Name it and Services parts: pick the right description for each term. Services shows the services deck,
/// Name it everything else. Answers feed the existing SM-2 schedule.
export function NameIt({ examCode, stepId, part, onComplete, seed, only, onScore }: PartProps & { seed?: number; only?: number[]; onScore?: OnScore }) {
  const services = part === 'services'
  const load = useCallback(async () => {
    const [cards, path] = await Promise.all([listFlashcards(examCode, stepId), getPath(examCode)])
    const step = path.steps.find((s) => s.id === stepId)
    const topics = await Promise.all((step?.topicIds ?? []).map((id) => getTopic(id)))
    return { cards: cards.filter((c) => (c.deck === 'services') === services && (!only || only.includes(c.id))), triggers: topics.flatMap((t) => t.lesson?.triggerWords ?? []) }
  }, [examCode, stepId, services, only])
  const state = useLoad(load)
  return (
    <article>
      <h2>{services ? 'Services' : 'Name it'}</h2>
      <Async state={state}>
        {({ cards, triggers }) =>
          cards.length === 0 ? <p>This exam has no flashcards yet.</p> : <Deck cards={cards} triggers={triggers} seed={seed} onComplete={onComplete} onScore={onScore} />
        }
      </Async>
    </article>
  )
}
