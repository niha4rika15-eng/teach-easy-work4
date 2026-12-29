import JSZip from 'jszip'
import type { QuestionPaperSection } from './question-paper'

export type QuestionPaperExportSection = 'student_paper' | 'answer_key' | 'matrix'

const SECTION_HEADINGS: Record<QuestionPaperExportSection, string> = {
  student_paper: 'Student Question Paper',
  answer_key: 'Answer Key & Step-Wise Marking Scheme',
  matrix: 'NAAC / NBA Question Paper Matrix',
}

export function extractQuestionPaperSection(
  text: string,
  section: QuestionPaperExportSection,
): string | null {
  const heading = SECTION_HEADINGS[section]
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const start = new RegExp(`^#{1,3}\\s+${escaped}\\s*$`, 'im').exec(text)
  if (!start || start.index === undefined) return null
  const bodyStart = start.index + start[0].length
  const remainder = text.slice(bodyStart)
  const nextHeading = remainder.match(/^#{1,3}\s+(?:Student Question Paper|Answer Key & Step-Wise Marking Scheme|NAAC \/ NBA Question Paper Matrix)\s*$/im)
  const body = remainder.slice(0, nextHeading?.index ?? remainder.length).trim()
  return body || null
}

export function markdownTableToCsv(text: string): string {
  return markdownTableRows(text)
    .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
    .join('\r\n')
}

function escapeExpression(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function validateQuestionPaperOutput(
  text: string,
  sections: QuestionPaperSection[],
  setCount: number,
): string | null {
  const studentPaper = extractQuestionPaperSection(text, 'student_paper')
  if (!studentPaper) return 'The student question paper section is missing.'
  const setHeadings = Array.from(studentPaper.matchAll(/^#{3}\s+Set\s+\d+\s*$/gim))
  if (setHeadings.length !== setCount) return `The student paper must contain exactly ${setCount} numbered set heading${setCount === 1 ? '' : 's'}.`
  for (let setIndex = 0; setIndex < setCount; setIndex += 1) {
    const heading = new RegExp(`^#{3}\\s+Set\\s+${setIndex + 1}\\s*$`, 'im').exec(studentPaper)
    if (!heading || heading.index === undefined) return `Set ${setIndex + 1} is missing from the student paper.`
    const setStart = heading.index + heading[0].length
    const nextSet = studentPaper.slice(setStart).match(/^#{3}\s+Set\s+\d+\s*$/im)
    const setText = studentPaper.slice(setStart, setStart + (nextSet?.index ?? studentPaper.length - setStart))
    for (const section of sections) {
      const sectionHeading = new RegExp(`^#{4}\\s+${escapeExpression(section.section_label)}\\s*$`, 'im').exec(setText)
      if (!sectionHeading || sectionHeading.index === undefined) return `Set ${setIndex + 1} is missing ${section.section_label}.`
      const sectionStart = sectionHeading.index + sectionHeading[0].length
      const nextSection = setText.slice(sectionStart).match(/^#{4}\s+.+$/im)
      const sectionText = setText.slice(sectionStart, sectionStart + (nextSection?.index ?? setText.length - sectionStart))
      const marks = Array.from(sectionText.matchAll(/\[(\d+(?:\.\d+)?)\s*marks?\]/gi), (match) => Number(match[1]))
      const displayedCount = section.total_questions_shown * (section.choice_rule === 'Internal Either-Or' ? 2 : 1)
      if (marks.length !== displayedCount || marks.some((value) => Math.abs(value - section.marks_per_question) > 0.001)) {
        return `${section.section_label} in Set ${setIndex + 1} must show ${displayedCount} question mark label${displayedCount === 1 ? '' : 's'}, each worth ${section.marks_per_question} marks.`
      }
    }
  }
  return null
}

function markdownTableRows(text: string): string[][] {
  return text.split(/\r?\n/)
    .filter((line) => /^\s*\|.*\|\s*$/.test(line))
    .filter((line) => !/^\s*\|[\s:|-]+\|\s*$/.test(line))
    .map((row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim()))
}

function xmlEscape(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

function columnName(index: number): string {
  let name = ''
  let value = index + 1
  while (value > 0) {
    const remainder = (value - 1) % 26
    name = String.fromCharCode(65 + remainder) + name
    value = Math.floor((value - 1) / 26)
  }
  return name
}

export async function markdownTableToXlsx(text: string): Promise<Buffer> {
  const rows = markdownTableRows(text)
  if (!rows.length) throw new Error('The question-paper matrix did not contain a valid table to export.')
  const worksheetRows = rows.map((row, rowIndex) => {
    const cells = row.map((value, columnIndex) => {
      const reference = `${columnName(columnIndex)}${rowIndex + 1}`
      return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`
    }).join('')
    return `<row r="${rowIndex + 1}">${cells}</row>`
  }).join('')
  const zip = new JSZip()
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
  zip.file('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Question Paper Matrix" sheetId="1" r:id="rId1"/></sheets></workbook>')
  zip.file('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
  zip.file('xl/worksheets/sheet1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${worksheetRows}</sheetData></worksheet>`)
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}
