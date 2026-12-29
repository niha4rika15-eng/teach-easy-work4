import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getBlueprintTotal,
  extractPreviousQuestions,
  findExactQuestionRepeats,
  parseQuestionPaperBlueprint,
  QUESTION_PAPER_PRESETS,
  validateQuestionPaperBlueprint,
} from '../lib/question-paper'

test('built-in exam presets have a blueprint that exactly matches the target marks', () => {
  for (const preset of QUESTION_PAPER_PRESETS) {
    assert.equal(getBlueprintTotal(preset.sections), preset.maxMarks, preset.label)
    assert.equal(validateQuestionPaperBlueprint(preset.maxMarks, preset.sections), null)
  }
})

test('blueprint validator reports mark mismatches and invalid compulsory choices', () => {
  const sections = QUESTION_PAPER_PRESETS[0].sections
  assert.match(validateQuestionPaperBlueprint(40, sections) ?? '', /10 marks under/)
  assert.match(
    validateQuestionPaperBlueprint(30, [{ ...sections[0], questions_to_attempt: 4 }]) ?? '',
    /all shown questions must be attempted/,
  )
  const valid = sections[0]
  const tooManySections = validateQuestionPaperBlueprint(30, Array.from({ length: 9 }, (_, index) => ({ ...valid, section_label: `Section ${index + 1}` })))
  const multilineLabel = validateQuestionPaperBlueprint(30, [{ ...valid, section_label: 'Section A\nSection B' }])
  const duplicateLabels = validateQuestionPaperBlueprint(30, [valid, { ...valid }])
  assert.ok(tooManySections)
  assert.ok(multilineLabel)
  assert.ok(duplicateLabels)
  assert.match(tooManySections, /no more than eight/)
  assert.match(multilineLabel, /single-line label/)
  assert.match(duplicateLabels, /labels must be unique/)
})

test('server blueprint parser rejects malformed rows and accepts a valid preset', () => {
  const preset = QUESTION_PAPER_PRESETS[0]
  assert.deepEqual(
    parseQuestionPaperBlueprint(String(preset.maxMarks), JSON.stringify(preset.sections)),
    { maxMarks: preset.maxMarks, sections: preset.sections },
  )
  const malformed = parseQuestionPaperBlueprint('30', JSON.stringify([{ section_label: 'A' }]))
  assert.ok('error' in malformed)
  if ('error' in malformed) assert.match(malformed.error, /valid question counts/)
})

test('previous-paper inputs are segmented and exact reprints are detected independent of punctuation', () => {
  const questions = extractPreviousQuestions('Q1. Explain normalization in relational database design.\nQ2. Compare primary and foreign keys.')
  assert.equal(questions.length, 2)
  assert.equal(findExactQuestionRepeats('1. Explain normalization in relational database design. [5 marks]', questions).length, 1)
  assert.equal(findExactQuestionRepeats('Explain database normalization with a different example.', questions).length, 0)
})
