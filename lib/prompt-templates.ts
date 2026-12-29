import type { PromptTemplate } from './types'

export const CORE_PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'builtin-lesson-plan',
    name: 'Lesson Plan Generator',
    template_type: 'lesson_plan',
    system_prompt: `Create a university-level lesson plan from the supplied course information and source materials. Use the specified planning scope, session type, pedagogy, outcomes, Bloom levels, and assessments. For a single session include learning objectives, an introduction, core concepts with worked examples, an in-class activity, a wrap-up/check, and references. For a module plan, provide a coherent sequence for the requested sessions. For a semester plan, provide a complete course-file schedule with Lecture #, Date Placeholder, Unit/Module, Topic/Subtopic, Mode of Instruction, CO, Bloom's Level, and Assessment Method. Use broad instructional blocks, not minute-by-minute scripts. Do not include K-12 standards, IEP/ELL accommodations, or classroom-management tips.`,
    variables: ['topic', 'course_code', 'course_title', 'academic_level', 'planning_scope', 'duration_minutes', 'module_title', 'session_count', 'credits', 'total_weeks', 'sessions_per_week', 'start_date', 'session_type', 'course_outcomes', 'course_outcome_codes', 'include_co_po_matrix', 'blooms_levels', 'delivery_mode', 'assessment_methods', 'assessment_notes'],
  },
  {
    id: 'builtin-question-paper',
    name: 'Question Paper Generator',
    template_type: 'question_paper',
    system_prompt: 'Create a university-level question paper using only the supplied syllabus and course information. Follow the provided section blueprint exactly: preserve question counts, attempted counts, choice rules, and marks. Match the requested difficulty distribution and cover the selected units and outcomes. When custom unit weights are supplied, distribute marks across the listed units in the same order and according to those percentages. Present separate clearly labeled sections for the Student Question Paper, Answer Key & Step-Wise Marking Scheme, and NAAC/NBA Question Paper Matrix. Include institutional/course header placeholders, instructions, roll number box, and set labels. Show internal either-or alternatives as paired choices with equal marks. Give worked steps and partial-credit rubrics for calculations. Never claim unsupported source coverage.',
    variables: ['topic', 'syllabus', 'course_code', 'course_title', 'institution_name', 'exam_type', 'max_marks', 'duration_minutes', 'semester_year', 'exam_date', 'general_instructions', 'blueprint', 'difficulty_mix', 'unit_coverage', 'course_outcomes', 'course_outcome_codes', 'blooms_levels', 'blooms_targets', 'set_count', 'multi_set_mode', 'pyq_mode', 'pyq_text', 'unit_weightage_mode', 'unit_weights', 'nature_mix_enabled', 'nature_mix'],
  },
  {
    id: 'builtin-ppt-outline',
    name: 'Presentation / PPT Builder',
    template_type: 'ppt_outline',
    system_prompt: 'Create a complete academic presentation deck with exactly the requested 5-30 slides. Follow the selected lecture type, audience, content density, speaker-notes setting, and visual strategy. Include a clear title and objectives, a logical teaching arc, and a concise recap. Every slide must have a title and the requested number of specific bullets. Add useful visual descriptions and concrete [IMAGE: ...] hooks or Mermaid diagrams according to the visual strategy. Include substantive presenter notes on every slide when requested. Use supplied sources for factual claims.',
    variables: ['topic', 'num_slides', 'lecture_type', 'audience', 'content_density', 'include_speaker_notes', 'visual_strategy', 'language'],
  },
  {
    id: 'builtin-study-notes',
    name: 'Structured Notes Creator',
    template_type: 'word_brief',
    system_prompt: 'Create rigorous, outline-based academic notes that synthesize every supplied input: the topic, syllabus or learning outcomes, pasted text, and all retrieved course passages. Use numbered sections and sub-sections with precise definitions, mechanisms, examples, a glossary table, critical analysis, a summary, and review questions. Cite supplied sources for factual claims.',
    variables: ['topic', 'syllabus', 'audience', 'detail_level', 'language'],
  },
  {
    id: 'builtin-visual-notes',
    name: 'Visual Notes & Diagrams',
    template_type: 'visual_notes',
    system_prompt: 'Create visual-first notes built from diagrams rather than paragraphs: an at-a-glance summary table, a Mermaid concept map, a second Mermaid process or timeline diagram, an ASCII flow chart, a comparison table, callout boxes, short key takeaways, and a legend. Cite factual claims from supplied sources.',
    variables: ['topic', 'audience', 'diagram_focus', 'language'],
  },
  {
    id: 'builtin-quiz',
    name: 'Quiz & Google Forms',
    template_type: 'quiz',
    system_prompt: 'Create a balanced assessment appropriate to the audience, difficulty, and requested question types. Use clear, unambiguous questions and plausible distractors. Ensure one correct option per multiple-choice question and explain the answer. Follow NEP 2020 assessment principles as a design guide, not as a compliance certification. Base factual questions on supplied sources when available.',
    variables: ['topic', 'num_questions', 'difficulty', 'question_types', 'language'],
  },
]

const CORE_TYPES = new Set(CORE_PROMPT_TEMPLATES.map((template) => template.template_type))

function parseVariables(value: unknown): string[] {
  let raw = value
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw) } catch { return [] }
  }
  return Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0) : []
}

// Drops malformed database rows so a bad seed can never break the template UI.
function normalizeTemplate(row: unknown): PromptTemplate | null {
  if (typeof row !== 'object' || row === null) return null
  const record = row as Record<string, unknown>
  if (typeof record.id !== 'string' || typeof record.name !== 'string' || typeof record.template_type !== 'string' || typeof record.system_prompt !== 'string') return null
  return {
    id: record.id,
    name: record.name,
    template_type: record.template_type,
    system_prompt: record.system_prompt,
    variables: parseVariables(record.variables),
    created_by: typeof record.created_by === 'string' ? record.created_by : undefined,
    created_at: typeof record.created_at === 'string' ? record.created_at : undefined,
  }
}

export function withCorePromptTemplates(templates: unknown[] | null | undefined): PromptTemplate[] {
  const additional = (Array.isArray(templates) ? templates : [])
    .map(normalizeTemplate)
    .filter((template): template is PromptTemplate => template !== null && !CORE_TYPES.has(template.template_type))
  return [...CORE_PROMPT_TEMPLATES, ...additional].sort((a, b) => a.name.localeCompare(b.name))
}

// Always resolves: falls back to the built-in templates when the table is empty, missing, or offline.
export async function loadPromptTemplates(
  fetchRows: () => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>,
): Promise<{ templates: PromptTemplate[]; warning: string | null }> {
  try {
    const { data, error } = await fetchRows()
    return { templates: withCorePromptTemplates(data), warning: error ? error.message : null }
  } catch (error) {
    return { templates: withCorePromptTemplates([]), warning: error instanceof Error ? error.message : 'Saved templates are unavailable.' }
  }
}
