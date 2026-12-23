import { EXCLUDE, GLOSSARY, HIDDEN_UNTIL_ANSWERED, NOT_ACRONYMS } from './glossary'

const singular = (key: string) => [GLOSSARY[key]].flat()[0]
const plural = (key: string) => [GLOSSARY[key]].flat()[1] ?? `${singular(key)}s`
const has = (key: string) => Object.hasOwn(GLOSSARY, key)

/// A "word" is a hyphenated compound (Multi-AZ, SSE-KMS), with a possessive, (S) or #11 ending kept on it.
const WORD = /(?<![A-Za-z0-9])(I\/O|[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)(\(S\)|#\d+)?(['’]s)?/g

interface Hit {
  key: string
  isPlural: boolean
}

/// The glossary entry a word or part names, plural included (VPCs).
function lookup(word: string): Hit | null {
  if (has(word)) return { key: word, isPlural: false }
  const base = word.slice(0, -1)
  return word.endsWith('s') && has(base) ? { key: base, isPlural: true } : null
}

const partsOf = (word: string) => (lookup(word) ? [word] : word.split('-'))

const norm = (s: string) => s.toLowerCase().replace(/-/g, ' ')
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/// True when the full words already stand next to the acronym, before or after it.
function spelledOut(text: string, start: number, end: number, key: string) {
  const words = `(?:${escape(norm(plural(key)))}|${escape(norm(singular(key)))})`
  const vendor = '(?:amazon |aws )?'
  const before = norm(text.slice(Math.max(0, start - 150), start))
  const after = norm(text.slice(end, end + 150))
  return (
    new RegExp(`${words}(?:\\s*[([]|,? or|,)?\\s*${vendor}$`).test(before) ||
    new RegExp(`^(?:\\s*[([][^()[\\]]*?|(?:,? stands for|,? is short for|:|,| –| —)\\s*(?:the |a |an )?${vendor})${words}`).test(after)
  )
}

const inUrl = (text: string, start: number) => /:\/\/\S*$/.test(text.slice(0, start))

const insideBrackets = (text: string, start: number) => {
  const before = text.slice(0, start)
  return before.split('(').length > before.split(')').length
}

/// Puts the full words in brackets after every acronym. For display only: matching and saved answers use the raw text.
export function expandAcronyms(text: string): string {
  return text.replace(WORD, (match, word: string, _ending, _possessive, start: number) => {
    if (inUrl(text, start)) return match
    const words = partsOf(word)
      .map(lookup)
      .filter((hit): hit is Hit => !!hit && !EXCLUDE.includes(hit.key))
      .filter((hit) => !spelledOut(text, start, start + match.length, hit.key))
      .map((hit) => (hit.isPlural ? plural(hit.key) : singular(hit.key)))
    if (!words.length) return match
    const full = [...new Set(words)].join(', ')
    return `${match} ${insideBrackets(text, start) ? `[${full}]` : `(${full})`}`
  })
}

/// How to show the text of one question or flashcard: as written while its meanings would give the answer away.
export const expanderFor = (ref: string | undefined, answered: boolean) =>
  !answered && ref && HIDDEN_UNTIL_ANSWERED.has(ref) ? (text: string) => text : expandAcronyms

/// Each known acronym of a text once, with its full words: the list shown under a diagram.
export function acronymsIn(text: string): [string, string][] {
  const found = new Map<string, string>()
  for (const [, word] of text.matchAll(WORD)) {
    for (const hit of partsOf(word).map(lookup)) {
      if (hit && !EXCLUDE.includes(hit.key)) found.set(hit.key, singular(hit.key))
    }
  }
  return [...found]
}

/// Words that look like an acronym (at least two capitals or digits, no fewer than small letters) but are not in the glossary.
export function unknownAcronyms(text: string): string[] {
  const unknown: string[] = []
  for (const [, word] of text.replace(/https?:\/\/\S+/g, ' ').matchAll(WORD)) {
    for (const part of partsOf(word)) {
      if (lookup(part) || NOT_ACRONYMS.has(part)) continue
      const stem = part.replace(/(?<=[A-Z0-9])s$/, '')
      const big = (stem.match(/[A-Z0-9]/g) ?? []).length
      const small = (stem.match(/[a-z]/g) ?? []).length
      if (/[A-Z]/.test(stem) && big >= 2 && big >= small) unknown.push(part)
    }
  }
  return unknown
}
