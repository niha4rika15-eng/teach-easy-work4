import assert from 'node:assert/strict'
import test from 'node:test'
import JSZip from 'jszip'
import { QUESTION_PAPER_PRESETS } from '../lib/question-paper'
import { extractQuestionPaperSection, markdownTableToCsv, markdownTableToXlsx, validateQuestionPaperOutput } from '../lib/question-paper-output'

const board = `## Student Question Paper
Course: CSBS204
Q1. Define normalization. [2 marks]
## Answer Key & Step-Wise Marking Scheme
Q1. Normalization organizes data to reduce redundancy. [2 marks]
## NAAC / NBA Question Paper Matrix
| Set | Q.No | Marks |
| --- | --- | --- |
| A | 1 | 2 |`

test('question-paper sections can be exported independently', () => {
  assert.match(extractQuestionPaperSection(board, 'student_paper') ?? '', /Define normalization/)
  assert.match(extractQuestionPaperSection(board, 'answer_key') ?? '', /redundancy/)
  assert.match(extractQuestionPaperSection(board, 'matrix') ?? '', /\| A \| 1 \| 2 \|/)
  assert.equal(extractQuestionPaperSection('missing markers', 'student_paper'), null)
})

test('question-paper matrix converts to quoted CSV rows', () => {
  assert.equal(markdownTableToCsv('| Set | Q.No | Marks |\n| --- | --- | --- |\n| A | 1 | 2 |'), '"Set","Q.No","Marks"\r\n"A","1","2"')
})

test('question-paper matrix exports a valid XLSX workbook', async () => {
  const buffer = await markdownTableToXlsx('| Set | Q.No | Marks |\n| --- | --- | --- |\n| A | 1 | 2 |')
  assert.equal(buffer.subarray(0, 2).toString('ascii'), 'PK')
  const workbook = await JSZip.loadAsync(buffer)
  const sheet = await workbook.file('xl/worksheets/sheet1.xml')?.async('string')
  assert.match(sheet ?? '', /<t xml:space="preserve">Set<\/t>/)
  assert.match(sheet ?? '', /<t xml:space="preserve">2<\/t>/)
})

test('question-paper output validator enforces numbered sets, sections, and exact marks', () => {
  const sections = QUESTION_PAPER_PRESETS[0].sections
  const sectionText = sections.map((section) => {
    const displayedCount = section.total_questions_shown * (section.choice_rule === 'Internal Either-Or' ? 2 : 1)
    const questions = Array.from({ length: displayedCount }, (_, index) => `Q${index + 1}. Sample question [${section.marks_per_question} marks]`).join('\n')
    return `#### ${section.section_label}\n${questions}`
  }).join('\n')
  const output = `## Student Question Paper\n### Set 1\n${sectionText}\n## Answer Key & Step-Wise Marking Scheme\nAnswers\n## NAAC / NBA Question Paper Matrix\n| Q | Marks |\n|---|---|\n| 1 | 2 |`
  assert.equal(validateQuestionPaperOutput(output, sections, 1), null)
  assert.match(validateQuestionPaperOutput(output.replace('[2 marks]', '[3 marks]'), sections, 1) ?? '', /each worth 2 marks/)
  assert.match(validateQuestionPaperOutput(output, sections, 2) ?? '', /exactly 2 numbered set/)
})
