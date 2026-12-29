export type GroundingCitation = {
  reference: string
  title: string
  document_id: string
  chunk_index: number
  similarity: number
  excerpt: string
}

export type GroundingSection = {
  index: number
  label: string
  status: 'sourced' | 'external'
  source_references: string[]
}

export type GroundingSummary = {
  status: 'sourced' | 'partial' | 'external'
  percentage: number
  threshold: number
  sections: GroundingSection[]
}

export function summarizeGrounding(
  text: string,
  citations: GroundingCitation[],
  threshold = 0.72,
): GroundingSummary {
  const headings = Array.from(text.matchAll(/^#{1,3}\s+.+$/gm))
  const blocks = headings.length
    ? headings.map((heading, index) => {
        const start = heading.index ?? 0
        const bodyStart = start + heading[0].length
        const end = headings[index + 1]?.index ?? text.length
        return { label: heading[0].replace(/^#+\s*/, '').trim(), content: text.slice(bodyStart, end) }
      })
    : text.split(/\n\s*\n/).map((content, index) => ({ label: `Block ${index + 1}`, content })).filter((block) => block.content.trim())
  const safeBlocks = blocks.length ? blocks : [{ label: 'Content', content: text }]
  const sections = safeBlocks.map((block, index) => {
    const referenced = new Set(Array.from(block.content.matchAll(/\[S(\d+)\]/g), (match) => `S${match[1]}`))
    const matched = citations
      .filter((citation) => referenced.has(citation.reference) && citation.similarity >= threshold)
      .map((citation) => citation.reference)
    return {
      index,
      label: block.label || `Block ${index + 1}`,
      status: matched.length ? 'sourced' as const : 'external' as const,
      source_references: matched,
    }
  })
  const groundedCount = sections.filter((section) => section.status === 'sourced').length
  const percentage = sections.length ? Math.round((groundedCount / sections.length) * 100) : 0
  return {
    status: groundedCount === 0 ? 'external' : groundedCount === sections.length ? 'sourced' : 'partial',
    percentage,
    threshold,
    sections,
  }
}
