export type GenerationGuide = {
  instructions: string
  maxTokens: number
  validate: (text: string) => string | null
}

const LANGUAGE_SCRIPTS: Record<string, string> = {
  Hindi: 'Devanagari script (हिन्दी)',
  Marathi: 'Devanagari script (मराठी)',
  Bengali: 'Bengali script (বাংলা)',
  Telugu: 'Telugu script (తెలుగు)',
  English: 'English',
}

export function languageInstruction(language: string) {
  const script = LANGUAGE_SCRIPTS[language] ?? language
  return [
    `Write headings, bullets, explanations, table cells, and speaker notes in ${language}, using ${script}. Do not transliterate into Latin letters.`,
    'Preserve exact structural labels required by the selected template, such as numbered slide markers, required question-paper section headings, JSON keys, and source citation markers.',
    'Keep technical terms understandable: give the English term in parentheses after its first use when helpful.',
    'Inside Mermaid diagrams, always wrap node labels in double quotes, e.g. A["लेबल"], so any script renders correctly.',
    'Never use LaTeX or $...$ math. Write formulas with Unicode, e.g. 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂.',
  ].join(' ')
}

function count(pattern: RegExp, text: string) {
  return (text.match(pattern) ?? []).length
}

const PPT: GenerationGuide = {
  maxTokens: 12000,
  instructions: `Produce a complete, presentation-ready slide deck in Markdown.
- Use exactly the requested number of slides (5-30); follow the selected lecture type, content density, and visual strategy.
- Use a teaching arc appropriate to the requested count: title/objectives, substantive content, an example/case or activity, recap, and a discussion/assessment where space allows.
- Format EVERY slide exactly like this:
## Slide N: <slide title>
**Key points:**
- Use the requested density (light: 3-4; balanced: 4-6; dense: 6-8 bullets), each a complete, specific idea — never one-word bullets
**Visual:** one sentence describing the image, chart, or diagram that should appear on the slide
[IMAGE: <3-6 word image search query>]   (or, for processes/relationships, a \`\`\`mermaid diagram instead)
**Speaker notes:** 3 to 5 presenter-ready sentences when notes are requested; omit this field when notes are disabled
- Mermaid diagrams on slides should be top-down (graph TD) with at most 8 nodes, each node label defined once.
- Keep visual descriptions and image hooks relevant to the selected visual strategy. [IMAGE: ...] queries must name a concrete, photographable subject from the topic, never abstract ideas such as agenda, objectives, classroom, discussion, icons, or checklists.`,
  validate: (text) => {
    const slides = count(/^##\s*Slide\s+\d+/gim, text)
    if (slides < 5 || slides > 30) return `Only ${slides} slides were produced; the deck must contain 5-30 complete slides.`
    return null
  },
}

const VISUAL_NOTES: GenerationGuide = {
  maxTokens: 10000,
  instructions: `Produce VISUAL notes — the structure should be mostly diagrams, tables, and visual layout, with short connecting text (no long paragraphs).
Required components, in this order:
1. "## At a glance" — a Markdown summary table (Concept | Meaning | Example).
2. "## Concept map" — a \`\`\`mermaid flowchart (graph TD or mindmap) connecting the main ideas.
3. "## Process / flow" — a second \`\`\`mermaid diagram (flowchart, sequenceDiagram, or timeline) showing a process, cause-and-effect, or chronology.
4. "## Text flow chart" — an ASCII flow chart inside a \`\`\`text block using boxes and arrows (e.g. [Input] --> [Step] --> [Output]).
5. "## Compare & contrast" — a second Markdown table comparing related ideas.
6. "## Key takeaways" — 5-8 short bullets, each starting with a bold keyword.
7. "## Legend" — explain diagram symbols.
Use visual layout cues: blockquote callouts like "> KEY IDEA:", "> REMEMBER:", "> COMMON MISTAKE:".
Mermaid must be valid syntax: quote every node label, define each node's label only once, prefer top-down (graph TD) layouts, one statement per line.`,
  validate: (text) => {
    if (count(/```mermaid/g, text) < 2) return 'Visual notes need at least two Mermaid diagrams.'
    if (count(/^\|.*\|\s*$/gm, text) < 4) return 'Visual notes need Markdown summary tables.'
    if (!/```text/.test(text)) return 'Visual notes need an ASCII flow chart in a ```text block.'
    return null
  },
}

const STRUCTURED_NOTES: GenerationGuide = {
  maxTokens: 12000,
  instructions: `Produce rigorous, comprehensive STRUCTURED academic notes (outline-based synthesis), not a visual summary.
- Use EVERY provided input: topic, audience, detail level, any syllabus/learning outcomes in the variables, all pasted text, and all reference passages. Do not skip a supplied passage; integrate each into the relevant section.
- Required outline:
# <Topic>
## 1. Learning outcomes (mapped to the syllabus/inputs)
## 2. Overview and context
## 3+. Core concepts — numbered sections with sub-sections (3.1, 3.2 ...), each containing a precise definition, explanation of mechanism/theory, an example, and its significance
## Key terms (glossary table: Term | Definition)
## Critical analysis (debates, limitations, applications, interdisciplinary links)
## Summary (bullet synthesis)
## Review questions (5-8, mix of recall and higher-order)
## Sources used (list each [S#] that was cited)
- Write with academic precision: correct terminology, accurate relationships, no filler. Prefer depth over brevity.`,
  validate: (text) => {
    if (count(/^##\s+/gm, text) < 6) return 'The notes are missing required outline sections.'
    if (text.length < 2500) return 'The notes are too short to be comprehensive.'
    return null
  },
}

const QUIZ: GenerationGuide = {
  maxTokens: 8000,
  instructions: 'For a quiz, return only valid JSON with this exact shape and no other top-level keys: {"questions":[{"question":"...","options":["...","..."],"correctAnswer":"...","points":1,"explanation":"..."}]}. Use 2-8 unique options per question and at most 50 questions. Every correctAnswer must exactly match one option. Put any required source citations in the explanation.',
  validate: () => null,
}

const LESSON_PLAN: GenerationGuide = {
  maxTokens: 10000,
  instructions: `Create a faculty-ready university lesson plan.
- Use the course code/title, academic level, planning scope, session type, delivery mode, course outcomes, Bloom levels, and assessment options supplied in the variables.
- Single-session structure: Learning Objectives; Introduction/Hook; Core Concepts and Worked Examples; In-Class Activity/Discussion; Wrap-Up and Assessment Check; Reading/References.
- Practical/lab sessions must include prerequisites, setup/safety notes, a stepwise procedure, exercise, expected observations, and viva/checkpoint questions.
- Tutorial/seminar sessions must include recap, guided problems or prompts, a debrief rubric, and follow-up task.
- Module scope must sequence the requested number of sessions. Semester scope must provide a course-file schedule table with lecture number, date placeholder, unit/module, topic/subtopic, mode, CO, Bloom level, and assessment.
- When requested, include a CO-to-PO/PSO mapping matrix with Low/Medium/High levels. Respect assessment notes and only use the selected COs and Bloom levels.
- Keep timing in broad blocks, not minute-by-minute scripts. Do not add K-12 standards, IEP/ELL accommodations, or classroom-management advice.`,
  validate: () => null,
}

const QUESTION_PAPER: GenerationGuide = {
  maxTokens: 14000,
  instructions: `Generate a complete university examination board using the supplied validated blueprint.
- Produce three clearly separated parts: Student Question Paper; Answer Key & Step-Wise Marking Scheme; NAAC/NBA Question Paper Matrix.
- Use these exact Markdown headings so each approved output can be exported separately: "## Student Question Paper", "## Answer Key & Step-Wise Marking Scheme", and "## NAAC / NBA Question Paper Matrix". Keep content under each heading in the requested language.
- Under the student-paper heading, use "### Set 1", "### Set 2", etc. for each requested set. Within each set, use "#### <section label>" exactly for every blueprint section. Put one explicit mark label such as "[2 marks]" beside every displayed question; an Internal Either-Or slot contains two alternatives and two equal mark labels.
- In the student paper include course/exam header, maximum marks, duration, set label, roll-number box, general instructions, and the exact section/question counts and choice rules from the blueprint.
- For each section, the attempted count multiplied by marks per question must equal its section total. The complete attempted paper must equal the target maximum marks exactly.
- Internal Either-Or means each numbered slot contains two alternatives of equal marks; do not count both alternatives toward the total.
- Parallel sets must cover the same units and keep the same marks, outcomes, Bloom levels, and difficulty mix, with different questions.
- Include question number, question type, marks, unit, CO, Bloom level, and difficulty with each question. Include worked steps and partial-credit criteria in the key; supply a row-wise matrix table.`,
  validate: (text) => {
    const requiredHeadings = [
      /^##\s+Student Question Paper\s*$/im,
      /^##\s+Answer Key & Step-Wise Marking Scheme\s*$/im,
      /^##\s+NAAC \/ NBA Question Paper Matrix\s*$/im,
    ]
    return requiredHeadings.every((heading) => heading.test(text))
      ? null
      : 'Return all three required headings exactly: Student Question Paper, Answer Key & Step-Wise Marking Scheme, and NAAC / NBA Question Paper Matrix.'
  },
}

const DEFAULT_GUIDE: GenerationGuide = { maxTokens: 8000, instructions: '', validate: () => null }

const GUIDES: Record<string, GenerationGuide> = {
  ppt_outline: PPT,
  visual_notes: VISUAL_NOTES,
  word_brief: STRUCTURED_NOTES,
  quiz: QUIZ,
  lesson_plan: LESSON_PLAN,
  question_paper: QUESTION_PAPER,
}

export function getGenerationGuide(templateType: string): GenerationGuide {
  return GUIDES[templateType] ?? DEFAULT_GUIDE
}
