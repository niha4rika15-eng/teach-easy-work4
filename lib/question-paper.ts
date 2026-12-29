export type ChoiceRule = 'All Compulsory' | 'Attempt Any X of Y' | 'Internal Either-Or'

export type QuestionPaperSection = {
  section_label: string
  question_type: string
  total_questions_shown: number
  questions_to_attempt: number
  marks_per_question: number
  choice_rule: ChoiceRule
  allow_subparts: boolean
}

export type QuestionPaperPreset = {
  label: string
  maxMarks: number
  durationMinutes: number
  sections: QuestionPaperSection[]
}

const QUESTION_TYPES = [
  'MCQ (4 Options)',
  'True / False',
  'Fill in the Blanks',
  'Short Answer (2–3 marks / ~50–75 words)',
  'Analytical / Conceptual (4–6 marks / ~150–250 words)',
  'Long / Descriptive (8–15 marks / ~400–600 words)',
  'Numerical / Problem-Solving',
  'Case Study / Scenario-Based',
  'Code Writing / Output Tracing / Algorithm',
  'Diagram / Labeling / Flowchart',
]

const section = (
  section_label: string,
  question_type: string,
  total_questions_shown: number,
  questions_to_attempt: number,
  marks_per_question: number,
  choice_rule: ChoiceRule,
): QuestionPaperSection => ({
  section_label,
  question_type,
  total_questions_shown,
  questions_to_attempt,
  marks_per_question,
  choice_rule,
  allow_subparts: false,
})

export const QUESTION_PAPER_PRESETS: QuestionPaperPreset[] = [
  {
    label: 'Mid-Semester · 30 marks',
    maxMarks: 30,
    durationMinutes: 90,
    sections: [
      section('Section A', 'Short Answer (2–3 marks / ~50–75 words)', 5, 5, 2, 'All Compulsory'),
      section('Section B', 'Analytical / Conceptual (4–6 marks / ~150–250 words)', 3, 2, 5, 'Attempt Any X of Y'),
      section('Section C', 'Long / Descriptive (8–15 marks / ~400–600 words)', 1, 1, 10, 'Internal Either-Or'),
    ],
  },
  {
    label: 'End-Semester · 70 marks',
    maxMarks: 70,
    durationMinutes: 180,
    sections: [
      section('Section A', 'Short Answer (2–3 marks / ~50–75 words)', 5, 5, 2, 'All Compulsory'),
      section('Section B', 'Analytical / Conceptual (4–6 marks / ~150–250 words)', 6, 4, 5, 'Attempt Any X of Y'),
      section('Section C', 'Long / Descriptive (8–15 marks / ~400–600 words)', 4, 4, 10, 'Internal Either-Or'),
    ],
  },
  {
    label: 'Class Test · 20 marks',
    maxMarks: 20,
    durationMinutes: 45,
    sections: [
      section('Section A', 'MCQ (4 Options)', 5, 5, 1, 'All Compulsory'),
      section('Section B', 'Short Answer (2–3 marks / ~50–75 words)', 3, 3, 5, 'Internal Either-Or'),
    ],
  },
  {
    label: 'Full Theory · 100 marks',
    maxMarks: 100,
    durationMinutes: 180,
    sections: [
      section('Section A', 'Short Answer (2–3 marks / ~50–75 words)', 10, 10, 2, 'All Compulsory'),
      section('Section B', 'Analytical / Conceptual (4–6 marks / ~150–250 words)', 7, 5, 6, 'Attempt Any X of Y'),
      section('Section C', 'Long / Descriptive (8–15 marks / ~400–600 words)', 5, 5, 10, 'Internal Either-Or'),
    ],
  },
]

export function getBlueprintTotal(sections: QuestionPaperSection[]): number {
  return sections.reduce(
    (total, item) => total + item.questions_to_attempt * item.marks_per_question,
    0,
  )
}

export function validateQuestionPaperBlueprint(
  maxMarks: number,
  sections: QuestionPaperSection[],
): string | null {
  if (!Number.isInteger(maxMarks) || maxMarks < 5 || maxMarks > 200) {
    return 'Maximum marks must be an integer from 5 to 200.'
  }
  if (sections.length === 0) return 'Add at least one section to the blueprint.'
  if (sections.length > 8) return 'A question paper can contain no more than eight sections.'
  const sectionLabels = sections.map((item) => item.section_label.trim().toLowerCase())
  if (new Set(sectionLabels).size !== sectionLabels.length) return 'Section labels must be unique.'
  for (let index = 0; index < sections.length; index += 1) {
    const item = sections[index]
    const row = index + 1
    if (!item.section_label.trim() || item.section_label.length > 80 || /[\r\n]/.test(item.section_label)) return `Section ${row} needs a single-line label of at most 80 characters.`
    if (!QUESTION_TYPES.includes(item.question_type)) return `Section ${row} needs a valid question type.`
    if (!Number.isInteger(item.total_questions_shown) || item.total_questions_shown < 1) {
      return `Section ${row} must show at least one question.`
    }
    if (
      !Number.isInteger(item.questions_to_attempt) ||
      item.questions_to_attempt < 1 ||
      item.questions_to_attempt > item.total_questions_shown
    ) {
      return `Section ${row} attempt count must be between 1 and the number shown.`
    }
    if (!Number.isFinite(item.marks_per_question) || item.marks_per_question < 0.5) {
      return `Section ${row} must assign at least 0.5 marks per question.`
    }
    if (item.choice_rule === 'All Compulsory' && item.questions_to_attempt !== item.total_questions_shown) {
      return `Section ${row} is compulsory, so all shown questions must be attempted.`
    }
  }
  const total = getBlueprintTotal(sections)
  if (Math.abs(total - maxMarks) > 0.001) {
    const difference = Math.abs(maxMarks - total)
    return `Blueprint totals ${total} marks, ${difference} ${difference === 1 ? 'mark' : 'marks'} ${total < maxMarks ? 'under' : 'over'} the ${maxMarks}-mark target.`
  }
  return null
}

export function readQuestionPaperSections(
  blueprintValue: string | undefined,
): { sections: QuestionPaperSection[] } | { error: string } {
  let sections: unknown
  try {
    sections = JSON.parse(blueprintValue ?? '')
  } catch {
    return { error: 'The question-paper section blueprint is invalid.' }
  }
  if (!Array.isArray(sections)) return { error: 'The question-paper section blueprint must be a list.' }
  const validSections = sections.filter((item): item is QuestionPaperSection => {
    if (typeof item !== 'object' || item === null) return false
    const sectionItem = item as Record<string, unknown>
    return (
      typeof sectionItem.section_label === 'string' &&
      typeof sectionItem.question_type === 'string' &&
      QUESTION_TYPES.includes(sectionItem.question_type) &&
      Number.isInteger(sectionItem.total_questions_shown) &&
      Number.isInteger(sectionItem.questions_to_attempt) &&
      typeof sectionItem.marks_per_question === 'number' &&
      typeof sectionItem.choice_rule === 'string' &&
      ['All Compulsory', 'Attempt Any X of Y', 'Internal Either-Or'].includes(sectionItem.choice_rule) &&
      typeof sectionItem.allow_subparts === 'boolean'
    )
  })
  if (validSections.length !== sections.length) return { error: 'Each blueprint section must include valid question counts, marks, and choice rules.' }
  return { sections: validSections }
}

export function parseQuestionPaperBlueprint(
  maxMarksValue: string | undefined,
  blueprintValue: string | undefined,
): { maxMarks: number; sections: QuestionPaperSection[] } | { error: string } {
  const maxMarks = Number(maxMarksValue)
  if (!Number.isInteger(maxMarks) || maxMarks < 5 || maxMarks > 200) {
    return { error: 'Maximum marks must be an integer from 5 to 200.' }
  }
  const parsed = readQuestionPaperSections(blueprintValue)
  if ('error' in parsed) return parsed
  const validSections = parsed.sections
  const error = validateQuestionPaperBlueprint(maxMarks, validSections)
  return error ? { error } : { maxMarks, sections: validSections }
}

export function extractPreviousQuestions(text: string): string[] {
  const lines = text.split(/\r?\n/)
  const questions: string[] = []
  let current = ''
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) {
      if (current.trim()) questions.push(current.trim())
      current = ''
      continue
    }
    const isQuestionStart = /^(?:(?:q(?:uestion)?\s*)?\d+\s*[.):]|[-*])\s*/i.test(trimmed)
    if (isQuestionStart && current.trim()) {
      questions.push(current.trim())
      current = ''
    }
    current += `${current ? ' ' : ''}${trimmed.replace(/^(?:(?:q(?:uestion)?\s*)?\d+\s*[.):]|[-*])\s*/i, '')}`
  }
  if (current.trim()) questions.push(current.trim())
  return questions.filter((question) => question.length >= 10)
}

function normalizeQuestionText(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

export function findExactQuestionRepeats(output: string, previousQuestions: string[]): string[] {
  const normalizedOutput = normalizeQuestionText(output)
  return previousQuestions.filter((question) => {
    const normalizedQuestion = normalizeQuestionText(question)
    return normalizedQuestion.length >= 20 && normalizedOutput.includes(normalizedQuestion)
  })
}
