import assert from 'node:assert/strict'
import test from 'node:test'
import { summarizeGrounding, type GroundingCitation } from '../lib/grounding'

const citations: GroundingCitation[] = [
  { reference: 'S1', title: 'Syllabus', document_id: 'doc-1', chunk_index: 0, similarity: 0.84, excerpt: 'Verified chunk excerpt' },
  { reference: 'S2', title: 'Notes', document_id: 'doc-2', chunk_index: 1, similarity: 0.71, excerpt: 'Below threshold excerpt' },
]

test('grounding badges require an exact citation label and a chunk match above threshold', () => {
  const summary = summarizeGrounding('## Supported\nClaim [S1].\n## External\nClaim [S2] and an invented [S3].', citations)
  assert.equal(summary.status, 'partial')
  assert.equal(summary.percentage, 50)
  assert.deepEqual(summary.sections.map((section) => section.status), ['sourced', 'external'])
  assert.deepEqual(summary.sections[0].source_references, ['S1'])
})

test('unreferenced text remains external even when source chunks exist', () => {
  assert.equal(summarizeGrounding('Claim without a citation.', citations).status, 'external')
})
