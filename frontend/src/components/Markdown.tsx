import ReactMarkdown from 'react-markdown'
import { expandAcronyms } from '../glossary/expand'

interface Node {
  type: string
  value?: string
  tagName?: string
  children?: Node[]
}

/// Expands acronyms in the rendered text only: the source, link addresses and code stay as written.
function acronyms() {
  const walk = (node: Node) => {
    if (node.tagName === 'code' || node.tagName === 'pre') return
    if (node.type === 'text' && node.value) node.value = expandAcronyms(node.value)
    node.children?.forEach(walk)
  }
  return walk
}

// react-markdown never renders raw HTML (no rehype-raw), so scripts and inline HTML stay text.
// Links are limited to https; images are not rendered at all (no external embeds).
function safeUrl(url: string): string {
  try {
    return new URL(url).protocol === 'https:' ? url : ''
  } catch {
    return ''
  }
}

export function Markdown({ source }: { source: string }) {
  return (
    <ReactMarkdown
      urlTransform={safeUrl}
      rehypePlugins={[acronyms]}
      disallowedElements={['img']}
      components={{
        a: ({ href, children }) =>
          href ? (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ) : (
            <>{children}</>
          ),
      }}
    >
      {source}
    </ReactMarkdown>
  )
}
