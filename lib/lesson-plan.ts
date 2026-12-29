const SESSION_TYPES = [
  'Lecture',
  'Theory',
  'Tutorial',
  'Practical / Lab',
  'Seminar / Presentation',
  'Blended / Hybrid',
  'Case Discussion',
  'Workshop / Hands-On',
]

const DELIVERY_MODES = [
  'Chalk & Talk / Slide-Assisted Lecture',
  'Case-Method / Discussion-Based',
  'Flipped Classroom',
  'Experiential / Hands-On / Lab-Based',
  'Problem-Based / Project-Based Learning (PBL)',
  'Collaborative / Peer Learning',
]

const ASSESSMENT_METHODS = [
  'None (Instructional Session Only)',
  'In-Class Check / Exit Ticket (2–3 Quick Questions)',
  'MCQ Quiz (Linkable to Google Form)',
  'Continuous Assessment / Homework Assignment',
  'Case Analysis / Short Write-up',
  'Viva / Oral Questioning',
  'Lab Evaluation / Practical Rubric',
]

const BLOOMS_LEVELS = [
  'BL1 - Remember (Recall / Define / List)',
  'BL2 - Understand (Explain / Summarize / Classify)',
  'BL3 - Apply (Solve / Demonstrate / Implement)',
  'BL4 - Analyze (Differentiate / Examine / Compare)',
  'BL5 - Evaluate (Critique / Justify / Assess)',
  'BL6 - Create (Design / Build / Propose)',
]

function isIntegerInRange(value: string | undefined, min: number, max: number) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= min && parsed <= max
}

export function validateLessonPlanVariables(variables: Record<string, string>): string | null {
  if (!variables.topic?.trim()) return 'Enter a topic or session focus for the lesson plan.'
  if (!['Single Session', 'Unit / Module Plan', 'Full Semester Session Plan'].includes(variables.planning_scope)) {
    return 'Choose a valid lesson-planning scope.'
  }
  if (!SESSION_TYPES.includes(variables.session_type)) return 'Choose a valid session type.'
  if (!DELIVERY_MODES.includes(variables.delivery_mode)) return 'Choose a valid pedagogy / delivery mode.'

  const blooms = (variables.blooms_levels ?? '').split(',').map((item) => item.trim()).filter(Boolean)
  if (!blooms.length || blooms.some((item) => !BLOOMS_LEVELS.includes(item))) {
    return 'Choose at least one valid Bloom level.'
  }

  const assessments = (variables.assessment_methods ?? '').split(',').map((item) => item.trim()).filter(Boolean)
  if (assessments.some((item) => !ASSESSMENT_METHODS.includes(item))) return 'Choose valid assessment methods.'
  if (assessments.includes(ASSESSMENT_METHODS[0]) && assessments.length > 1) {
    return 'Instructional-session-only cannot be combined with another assessment method.'
  }

  if (variables.planning_scope === 'Single Session' && !isIntegerInRange(variables.duration_minutes, 15, 240)) {
    return 'Session duration must be from 15 to 240 minutes.'
  }
  if (variables.planning_scope === 'Unit / Module Plan') {
    if (!variables.module_title?.trim()) return 'Enter a module title.'
    if (!isIntegerInRange(variables.session_count, 2, 20)) return 'Module session count must be from 2 to 20.'
    if (!['1 Credit', '2 Credits', '3 Credits', '4 Credits'].includes(variables.credits)) {
      return 'Choose a valid credit count.'
    }
  }
  if (variables.planning_scope === 'Full Semester Session Plan') {
    if (!isIntegerInRange(variables.total_weeks, 1, 52)) return 'Semester duration must be from 1 to 52 weeks.'
    if (!isIntegerInRange(variables.sessions_per_week, 1, 7)) return 'Sessions per week must be from 1 to 7.'
    if (variables.start_date && !/^\d{4}-\d{2}-\d{2}$/.test(variables.start_date)) return 'Enter a valid semester start date.'
  }
  return null
}
