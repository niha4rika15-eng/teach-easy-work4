import assert from 'node:assert/strict'
import test from 'node:test'
import { validateLessonPlanVariables } from '../lib/lesson-plan'

const validSession = {
  topic: 'Database normalization',
  planning_scope: 'Single Session',
  duration_minutes: '60',
  session_type: 'Lecture',
  delivery_mode: 'Chalk & Talk / Slide-Assisted Lecture',
  blooms_levels: 'BL2 - Understand (Explain / Summarize / Classify), BL3 - Apply (Solve / Demonstrate / Implement)',
  assessment_methods: 'In-Class Check / Exit Ticket (2–3 Quick Questions)',
}

test('lesson-plan validator accepts a valid session and rejects missing Bloom levels', () => {
  assert.equal(validateLessonPlanVariables(validSession), null)
  assert.match(validateLessonPlanVariables({ ...validSession, blooms_levels: '' }) ?? '', /at least one valid Bloom level/)
})

test('lesson-plan validator checks module scope and mutually exclusive assessment', () => {
  const modulePlan = {
    ...validSession,
    planning_scope: 'Unit / Module Plan',
    module_title: 'Data Structures',
    session_count: '8',
    credits: '3 Credits',
  }
  assert.equal(validateLessonPlanVariables(modulePlan), null)
  assert.match(
    validateLessonPlanVariables({ ...validSession, assessment_methods: 'None (Instructional Session Only), MCQ Quiz (Linkable to Google Form)' }) ?? '',
    /cannot be combined/,
  )
})
