import { expanderFor } from '../glossary/expand'
/// A memory hook in plain text. Nothing is shown when the pack has no mnemonic for the item.
export function Mnemonic({ text, itemRef, answered = true }: { text?: string | null; itemRef?: string; answered?: boolean }) {
  if (!text) return null
  const x = expanderFor(itemRef, answered)
  return (
    <aside className="mnemonic">
      <p>{x(text)}</p>
    </aside>
  )
}
