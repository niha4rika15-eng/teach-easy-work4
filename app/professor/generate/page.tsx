'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppNav } from '@/components/app-nav';
import { GeneratedContent, renderMermaidPng } from '@/components/generated-content';
import { extractMermaidBlocks } from '@/lib/content-segments';
import { useAuth } from '@/lib/auth-context';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/lib/supabase/client';
import { PromptTemplate, Generation, LANGUAGES, TEMPLATE_TYPE_LABELS } from '@/lib/types';
import { CORE_PROMPT_TEMPLATES, loadPromptTemplates, withCorePromptTemplates } from '@/lib/prompt-templates';
import { formatEvidenceRisk, formatNepScore, formatQualityScore, SCORE_DISCLAIMER } from '@/lib/scores';
import { readDraft, writeDraft } from '@/lib/draft-storage';
import { summarizeGrounding } from '@/lib/grounding';
import { FileText, Sparkles, Brain, Globe, Download, CheckCircle2, Loader2, ExternalLink, BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { toast } from 'sonner';
import {
  getBlueprintTotal,
  QUESTION_PAPER_PRESETS,
  readQuestionPaperSections,
  validateQuestionPaperBlueprint,
  type QuestionPaperSection,
} from '@/lib/question-paper';

const LESSON_SCOPES = ['Single Session', 'Unit / Module Plan', 'Full Semester Session Plan'];
const SESSION_TYPES = ['Lecture', 'Theory', 'Tutorial', 'Practical / Lab', 'Seminar / Presentation', 'Blended / Hybrid', 'Case Discussion', 'Workshop / Hands-On'];
const DELIVERY_MODES = ['Chalk & Talk / Slide-Assisted Lecture', 'Case-Method / Discussion-Based', 'Flipped Classroom', 'Experiential / Hands-On / Lab-Based', 'Problem-Based / Project-Based Learning (PBL)', 'Collaborative / Peer Learning'];
const ASSESSMENT_METHODS = ['None (Instructional Session Only)', 'In-Class Check / Exit Ticket (2–3 Quick Questions)', 'MCQ Quiz (Linkable to Google Form)', 'Continuous Assessment / Homework Assignment', 'Case Analysis / Short Write-up', 'Viva / Oral Questioning', 'Lab Evaluation / Practical Rubric'];
const BLOOMS_LEVELS = ['BL1 - Remember (Recall / Define / List)', 'BL2 - Understand (Explain / Summarize / Classify)', 'BL3 - Apply (Solve / Demonstrate / Implement)', 'BL4 - Analyze (Differentiate / Examine / Compare)', 'BL5 - Evaluate (Critique / Justify / Assess)', 'BL6 - Create (Design / Build / Propose)'];
const QUESTION_BLOOMS_LEVELS = ['BL1 - Remember', 'BL2 - Understand', 'BL3 - Apply', 'BL4 - Analyze', 'BL5 - Evaluate', 'BL6 - Create'];
const COURSE_OUTCOMES = ['CO1', 'CO2', 'CO3', 'CO4', 'CO5', 'CO6'];
const QUESTION_TYPES = ['MCQ (4 Options)', 'True / False', 'Fill in the Blanks', 'Short Answer (2–3 marks / ~50–75 words)', 'Analytical / Conceptual (4–6 marks / ~150–250 words)', 'Long / Descriptive (8–15 marks / ~400–600 words)', 'Numerical / Problem-Solving', 'Case Study / Scenario-Based', 'Code Writing / Output Tracing / Algorithm', 'Diagram / Labeling / Flowchart'];
const CHOICE_RULES = ['All Compulsory', 'Attempt Any X of Y', 'Internal Either-Or'];
const EXAM_TYPES = ['Mid-Semester / Internal Assessment', 'End-Semester Examination', 'Class Test / Surprise Quiz', 'Sessional / Periodic Test', 'Re-exam / Supplementary', 'Practical / Lab Exam'];

type SourceDocument = {
  id: string
  title: string
  chunk_count: number
  status: 'processing' | 'ready' | 'failed'
  error_message: string | null
}

function isSourceDocument(value: unknown): value is SourceDocument {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.chunk_count === 'number' &&
    (value.status === 'processing' || value.status === 'ready' || value.status === 'failed') &&
    (typeof value.error_message === 'string' || value.error_message === null)
}

function initialTemplateVariables(template: PromptTemplate): Record<string, string> {
  const variables: Record<string, string> = Object.fromEntries(template.variables.map((name) => [name, '']));
  if (template.template_type === 'lesson_plan') {
    return {
      ...variables,
      planning_scope: 'Single Session',
      duration_minutes: '60',
      session_type: 'Lecture',
      delivery_mode: DELIVERY_MODES[0],
      course_outcomes: '',
      blooms_levels: 'BL2 - Understand (Explain / Summarize / Classify), BL3 - Apply (Solve / Demonstrate / Implement)',
      course_outcome_codes: 'CO1, CO2',
      include_co_po_matrix: 'false',
      assessment_methods: 'In-Class Check / Exit Ticket (2–3 Quick Questions)',
      total_weeks: '15',
      sessions_per_week: '3',
      credits: '3 Credits',
      session_count: '4',
    };
  }
  if (template.template_type === 'question_paper') {
    const preset = QUESTION_PAPER_PRESETS[0];
    return {
      ...variables,
      exam_type: EXAM_TYPES[0],
      max_marks: String(preset.maxMarks),
      duration_minutes: String(preset.durationMinutes),
      blueprint: JSON.stringify(preset.sections),
      difficulty_easy: '30',
      difficulty_medium: '50',
      difficulty_hard: '20',
      unit_coverage: 'Unit 1, Unit 2, Unit 3',
      unit_weightage_mode: 'Equal Weightage',
      unit_weights: '34, 33, 33',
      pyq_mode: 'Ignore PYQs',
      pyq_text: '',
      nature_mix_enabled: 'false',
      nature_mix: '50, 30, 20',
      course_outcomes: 'CO1, CO2, CO3',
      blooms_levels: 'BL2 - Understand, BL3 - Apply, BL4 - Analyze',
      blooms_targets: '',
      course_outcome_codes: 'CO1, CO2, CO3',
      set_count: '1',
      multi_set_mode: 'Parallel Equivalent Sets',
      general_instructions: 'Answer all compulsory questions. Write clearly and show all relevant working. Use standard SI units where applicable.',
    };
  }
  if (template.template_type === 'ppt_outline') {
    return {
      ...variables,
      num_slides: '10',
      lecture_type: 'Core Theory',
      audience: 'Undergraduate university students',
      content_density: 'Balanced (4-6 bullets)',
      include_speaker_notes: 'true',
      visual_strategy: 'Balanced visuals',
    };
  }
  return variables;
}

function equalUnitWeights(count: number): number[] {
  if (count < 1) return [];
  const base = Math.floor(100 / count);
  return Array.from({ length: count }, (_, index) => base + (index === count - 1 ? 100 - base * count : 0));
}

function FormSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <select value={value} onChange={(event) => onChange(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </div>
  );
}

function MultiChoice({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (value: string) => void }) {
  const selected = value.split(',').map((item) => item.trim()).filter(Boolean);
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <label key={option} className="flex items-start gap-2 rounded-md border border-border/60 p-2 text-sm">
            <input
              type="checkbox"
              checked={selected.includes(option)}
              onChange={() => onChange(selected.includes(option) ? selected.filter((item) => item !== option).join(', ') : [...selected, option].join(', '))}
              className="mt-0.5 accent-primary"
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isGeneration(value: unknown): value is Generation {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.user_id === 'string' &&
    typeof value.template_type === 'string' &&
    typeof value.target_language === 'string' &&
    isRecord(value.input_variables) &&
    typeof value.training_opt_in === 'boolean' &&
    typeof value.status === 'string' &&
    typeof value.created_at === 'string'
  );
}

type GeneratorDraft = {
  templateType: string
  language: string
  variables: Record<string, string>
  sourceContent: string
  useDocuments: boolean
  selectedDocumentId: string
  saveSource: boolean
  resultId: string | null
}

function isGeneratorDraft(value: unknown): value is GeneratorDraft {
  return isRecord(value) &&
    typeof value.templateType === 'string' &&
    typeof value.language === 'string' &&
    isRecord(value.variables) &&
    Object.values(value.variables).every((item) => typeof item === 'string') &&
    typeof value.sourceContent === 'string' &&
    typeof value.useDocuments === 'boolean' &&
    typeof value.selectedDocumentId === 'string' &&
    typeof value.saveSource === 'boolean' &&
    (value.resultId === null || typeof value.resultId === 'string')
}

type SourceCitation = {
  reference: string
  title: string
  document_id: string
  chunk_index: number
  similarity: number
  excerpt: string
}

function isSourceCitation(value: unknown): value is SourceCitation {
  return (
    isRecord(value) &&
    typeof value.reference === 'string' &&
    typeof value.title === 'string' &&
    typeof value.document_id === 'string' &&
    typeof value.chunk_index === 'number' &&
    typeof value.similarity === 'number' &&
    typeof value.excerpt === 'string'
  )
}

async function readJsonResponse(response: Response, failureMessage: string): Promise<unknown> {
  const responseText = await response.text();
  let data: unknown;

  try {
    data = JSON.parse(responseText);
  } catch {
    throw new Error(`Server returned a non-JSON response (${response.status}).`);
  }

  if (!response.ok) {
    const message =
      isRecord(data) && typeof data.error === 'string'
        ? data.error
        : `${failureMessage} (status ${response.status})`;
    throw new Error(message);
  }

  return data;
}

async function readErrorResponse(response: Response, failureMessage: string): Promise<Error> {
  const responseText = await response.text();

  try {
    const data: unknown = JSON.parse(responseText);
    if (isRecord(data) && typeof data.error === 'string') {
      return new Error(data.error);
    }
  } catch {
    if (!responseText) {
      return new Error(`${failureMessage} (status ${response.status})`);
    }
  }

  return new Error(
    responseText || `${failureMessage} (status ${response.status})`
  );
}

const MAX_EXPORT_DIAGRAM_CHARS = 3_500_000;

export default function GeneratePage() {
  const { profile } = useAuth();
  const router = useRouter();
  const [templates, setTemplates] = useState<PromptTemplate[]>(() => withCorePromptTemplates([]));
  const [selectedTemplate, setSelectedTemplate] = useState<PromptTemplate | null>(
    () => CORE_PROMPT_TEMPLATES.find((template) => template.template_type === 'ppt_outline') ?? null,
  );
  const [language, setLanguage] = useState('English');
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [sourceContent, setSourceContent] = useState('');
  const [useDocuments, setUseDocuments] = useState(true);
  const [sourceDocuments, setSourceDocuments] = useState<SourceDocument[]>([]);
  const [selectedDocumentId, setSelectedDocumentId] = useState('');
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceFileInputVersion, setSourceFileInputVersion] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'indexing' | 'ready' | 'failed'>('idle');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [extractingOutcomes, setExtractingOutcomes] = useState(false);
  const [saveSource, setSaveSource] = useState(false);
  const [sources, setSources] = useState<SourceCitation[]>([]);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<Generation | null>(null);
  const [editingOutput, setEditingOutput] = useState(false);
  const [editedOutput, setEditedOutput] = useState('');
  const [savingOutput, setSavingOutput] = useState(false);
  const [outputSaveError, setOutputSaveError] = useState<string | null>(null);
  const [creatingForm, setCreatingForm] = useState(false);
  const [quizLink, setQuizLink] = useState<{ student_quiz_link: string; professor_results_link: string | null } | null>(null);
  const [evaluationWarning, setEvaluationWarning] = useState<string | null>(null);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [draftSaveState, setDraftSaveState] = useState<'saving' | 'saved' | 'error'>('saved');
  const draftKey = profile ? `teach-easy:${profile.id}:generator` : null;

  const loadSourceDocuments = useCallback(async () => {
    const response = await fetch('/api/professor/documents', { cache: 'no-store' });
    const data = await readJsonResponse(response, 'Could not load source documents');
    if (!isRecord(data) || !Array.isArray(data.documents) || !data.documents.every(isSourceDocument)) {
      throw new Error('The server returned an invalid source-document list.');
    }
    setSourceDocuments(data.documents);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const { templates: availableTemplates, warning } = await loadPromptTemplates(() => supabase.from('prompt_templates').select('*').order('name'));
      if (warning) toast.error(`Could not load saved templates; built-in templates remain available. ${warning}`);
      if (!active) return;
      setTemplates(availableTemplates);
      const search = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const requestedTemplate = search?.get('template') ?? null;
      const requestedGeneration = search?.get('generation') ?? null;
      const handoff = search?.get('handoff') === '1';
      let savedDraft: GeneratorDraft | null = null;
      if (draftKey) {
        try {
          const value = await readDraft<unknown>(draftKey);
          if (value && isGeneratorDraft(value)) savedDraft = value;
        } catch (error) {
          toast.error(error instanceof Error ? `Could not restore your local draft. ${error.message}` : 'Could not restore your local draft.');
        }
      }
      if (!active) return;
      const preferred = availableTemplates.find((template) => template.template_type === requestedTemplate || template.id === requestedTemplate)
        ?? availableTemplates.find((template) => template.template_type === savedDraft?.templateType)
        ?? availableTemplates.find((template) => template.template_type === 'ppt_outline')
        ?? availableTemplates[0];
      if (preferred) {
        setSelectedTemplate(preferred);
        const useSavedValues = !!savedDraft && (!requestedTemplate || handoff || savedDraft.templateType === preferred.template_type);
        const carriedVariables = useSavedValues && savedDraft
          ? savedDraft.templateType === preferred.template_type
            ? savedDraft.variables
            : Object.fromEntries(Object.entries(savedDraft.variables).filter(([name]) => preferred.variables.includes(name)))
          : {};
        setVariables(useSavedValues ? { ...initialTemplateVariables(preferred), ...carriedVariables } : initialTemplateVariables(preferred));
        if (useSavedValues && savedDraft) {
          setLanguage(savedDraft.language);
          setSourceContent(savedDraft.sourceContent);
          setUseDocuments(savedDraft.useDocuments);
          setSelectedDocumentId(savedDraft.selectedDocumentId);
          setSaveSource(savedDraft.saveSource);
          if (!handoff && savedDraft.resultId && savedDraft.templateType === preferred.template_type && profile) {
            const { data, error } = await supabase.from('generations').select('*').eq('id', savedDraft.resultId).eq('user_id', profile.id).maybeSingle();
            if (error) toast.error(`Could not restore the last saved generation. ${error.message}`);
            else if (data && isGeneration(data)) {
              setResult(data);
              setSources(Array.isArray(data.source_citations) ? data.source_citations.filter(isSourceCitation) : []);
            }
          }
        } else {
          setSourceContent('');
          setSelectedDocumentId('');
          setResult(null);
        }
        if (requestedGeneration && profile) {
          const { data, error } = await supabase.from('generations').select('*').eq('id', requestedGeneration).eq('user_id', profile.id).maybeSingle();
          if (error) toast.error(`Could not load this saved generation. ${error.message}`);
          else if (data && isGeneration(data)) {
            setResult(data);
            setLanguage(data.target_language);
            setSources(Array.isArray(data.source_citations) ? data.source_citations.filter(isSourceCitation) : []);
          } else {
            toast.error('This saved generation was not found in your account.');
          }
        }
      }
      setDraftHydrated(!!draftKey);
    })();
    return () => { active = false; };
  }, [draftKey, profile]);

  useEffect(() => {
    if (!profile || !draftKey || !draftHydrated || !selectedTemplate) return;
    const timeout = window.setTimeout(() => {
      setDraftSaveState('saving');
      const draft: GeneratorDraft = {
        templateType: selectedTemplate.template_type,
        language,
        variables,
        sourceContent,
        useDocuments,
        selectedDocumentId,
        saveSource,
        resultId: result?.id ?? null,
      };
      writeDraft(draftKey, draft)
        .then(() => setDraftSaveState('saved'))
        .catch((error: unknown) => {
          setDraftSaveState('error');
          toast.error(error instanceof Error ? `Could not save your local draft. ${error.message}` : 'Could not save your local draft.');
        });
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [draftHydrated, draftKey, language, profile, result?.id, saveSource, selectedDocumentId, selectedTemplate, sourceContent, useDocuments, variables]);

  useEffect(() => {
    if (!generating && !savingOutput && draftSaveState !== 'saving' && draftSaveState !== 'error') return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [draftSaveState, generating, savingOutput]);

  useEffect(() => {
    if (!editingOutput || !result || editedOutput === (result.generated_text ?? '') || savingOutput) return;
    const timeout = window.setTimeout(async () => {
      if (!profile) return;
      setSavingOutput(true);
      setOutputSaveError(null);
      const citations = (result.source_citations ?? []).filter(isSourceCitation);
      const groundingSummary = summarizeGrounding(editedOutput, citations);
      const { data, error } = await supabase
        .from('generations')
        .update({
          generated_text: editedOutput,
          grounding_status: groundingSummary.status,
          grounding_percentage: groundingSummary.percentage,
          grounding_summary: groundingSummary,
        })
        .eq('id', result.id)
        .eq('user_id', profile.id)
        .select('*')
        .single();
      if (error) {
        setOutputSaveError(error.message);
        setSavingOutput(false);
        return;
      }
      if (!isGeneration(data)) {
        setOutputSaveError('The saved generation response was invalid.');
        setSavingOutput(false);
        return;
      }
      setResult(data);
      setSavingOutput(false);
    }, 900);
    return () => window.clearTimeout(timeout);
  }, [editedOutput, editingOutput, profile, result, savingOutput]);

  useEffect(() => {
    if (!profile) return;
    const timeout = window.setTimeout(() => {
      loadSourceDocuments().catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : 'Could not load source documents.');
      });
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [loadSourceDocuments, profile]);

  function setVariable(name: string, value: string) {
    setVariables((current) => ({ ...current, [name]: value }));
  }

  function handleTemplateChange(templateId: string) {
    const tmpl = templates.find((t) => t.id === templateId);
    if (tmpl) {
      setSelectedTemplate(tmpl);
      setVariables(initialTemplateVariables(tmpl));
      setResult(null);
    }
  }

  async function handleHandoff(templateType: 'lesson_plan' | 'question_paper') {
      if (!profile || !draftKey || !selectedTemplate) return;
      const toastId = toast.loading('Saving your current work before switching boards…');
      try {
        await writeDraft(draftKey, {
          templateType: selectedTemplate.template_type,
          language,
          variables,
          sourceContent,
          useDocuments,
          selectedDocumentId,
          saveSource,
          resultId: result?.id ?? null,
        } satisfies GeneratorDraft);
        toast.success('Draft saved. Opening the next board…', { id: toastId });
        router.push(`/professor/generate?template=${templateType}&handoff=1`);
      } catch (error) {
        toast.error(error instanceof Error ? `Could not save your work before switching. ${error.message}` : 'Could not save your work before switching.', { id: toastId });
    }
  }

  const questionPaperMode = selectedTemplate?.template_type === 'question_paper';
  const lessonPlanMode = selectedTemplate?.template_type === 'lesson_plan';
  const pptMode = selectedTemplate?.template_type === 'ppt_outline';
  const pptSlideCount = Number(variables.num_slides);
  const pptSlideCountValid = !pptMode || (Number.isInteger(pptSlideCount) && pptSlideCount >= 5 && pptSlideCount <= 30);
  const parsedBlueprintSections = questionPaperMode
    ? readQuestionPaperSections(variables.blueprint)
    : null;
  const questionPaperSections = parsedBlueprintSections && !('error' in parsedBlueprintSections) ? parsedBlueprintSections.sections : [];
  const blueprintError = questionPaperMode && parsedBlueprintSections
    ? 'error' in parsedBlueprintSections
      ? parsedBlueprintSections.error
      : validateQuestionPaperBlueprint(Number(variables.max_marks), parsedBlueprintSections.sections)
    : null;
  const difficultyTotal = ['difficulty_easy', 'difficulty_medium', 'difficulty_hard']
    .reduce((total, key) => total + (Number(variables[key]) || 0), 0);
  const difficultyValues = ['difficulty_easy', 'difficulty_medium', 'difficulty_hard'].map((key) => Number(variables[key]));
  const difficultyValid = !questionPaperMode || (
    difficultyValues.every((value) => Number.isInteger(value) && value >= 0 && value <= 100) &&
    difficultyTotal === 100
  );
  const unitNames = (variables.unit_coverage ?? '').split(',').map((unit) => unit.trim()).filter(Boolean);
  const unitWeights = (variables.unit_weights ?? '').split(',').map((item) => Number(item.trim()));
  const unitWeightageValid = !questionPaperMode || variables.unit_weightage_mode !== 'Custom % per Unit' ||
    (unitNames.length > 0 && unitNames.length <= 10 && new Set(unitNames.map((unit) => unit.toLowerCase())).size === unitNames.length &&
      unitWeights.length === unitNames.length && unitWeights.every((value) => Number.isInteger(value) && value >= 0 && value <= 100) &&
      unitWeights.reduce((total, value) => total + value, 0) === 100);
  const natureMixValues = (variables.nature_mix ?? '').split(',').map((item) => Number(item.trim()));
  const natureMixValid = !questionPaperMode || variables.nature_mix_enabled !== 'true' ||
    (natureMixValues.length === 3 && natureMixValues.every((value) => Number.isInteger(value) && value >= 0 && value <= 100) && natureMixValues.reduce((total, value) => total + value, 0) === 100);
  const lessonScopeValid = !lessonPlanMode || (
    Boolean(variables.topic?.trim()) &&
    Boolean(variables.blooms_levels?.trim()) &&
    (variables.planning_scope === 'Single Session'
      ? Number.isInteger(Number(variables.duration_minutes)) && Number(variables.duration_minutes) >= 15 && Number(variables.duration_minutes) <= 240
      : variables.planning_scope === 'Unit / Module Plan'
        ? Boolean(variables.module_title?.trim()) && Number.isInteger(Number(variables.session_count)) && Number(variables.session_count) >= 2 && Number(variables.session_count) <= 20
        : Number.isInteger(Number(variables.total_weeks)) && Number(variables.total_weeks) > 0 && Number(variables.total_weeks) <= 52 &&
          Number.isInteger(Number(variables.sessions_per_week)) && Number(variables.sessions_per_week) > 0 && Number(variables.sessions_per_week) <= 7)
  );
  const canGenerate = !generating && !blueprintError && difficultyValid && unitWeightageValid && natureMixValid && pptSlideCountValid &&
    lessonScopeValid &&
    (!lessonPlanMode || Boolean(variables.topic?.trim() && variables.blooms_levels?.trim())) &&
    (!questionPaperMode || Boolean(variables.course_code?.trim() && variables.course_title?.trim()));

  function updateQuestionPaperSection(index: number, patch: Partial<QuestionPaperSection>) {
    if (!parsedBlueprintSections || 'error' in parsedBlueprintSections) return;
    const updated = parsedBlueprintSections.sections.map((item, currentIndex) => currentIndex === index ? { ...item, ...patch } : item);
    setVariable('blueprint', JSON.stringify(updated));
  }

  function moveQuestionPaperSection(index: number, direction: -1 | 1) {
    if (!parsedBlueprintSections || 'error' in parsedBlueprintSections) return;
    const target = index + direction;
    if (target < 0 || target >= parsedBlueprintSections.sections.length) return;
    const updated = [...parsedBlueprintSections.sections];
    const [moved] = updated.splice(index, 1);
    updated.splice(target, 0, moved);
    setVariable('blueprint', JSON.stringify(updated));
  }

  function updateAssessmentMethods(value: string) {
    const none = 'None (Instructional Session Only)';
    const previous = (variables.assessment_methods ?? '').split(',').map((item) => item.trim()).filter(Boolean);
    const next = value.split(',').map((item) => item.trim()).filter(Boolean);
    if (next.includes(none)) {
      setVariable('assessment_methods', previous.includes(none) ? next.filter((item) => item !== none).join(', ') : none);
    } else {
      setVariable('assessment_methods', value);
    }
  }

  async function uploadSourceDocument() {
    if (!sourceFile) {
      toast.error('Choose a PDF, DOCX, TXT, or Markdown file first.');
      return;
    }
    setUploadStatus('uploading');
    setUploadError(null);
    const timer = window.setTimeout(() => setUploadStatus((status) => status === 'uploading' ? 'indexing' : status), 500);
    try {
      const form = new FormData();
      form.set('file', sourceFile);
      form.set('title', sourceFile.name.replace(/\.[^.]+$/, ''));
      const response = await fetch('/api/professor/documents', { method: 'POST', body: form });
      const data = await readJsonResponse(response, 'Source-document upload failed');
      if (!isRecord(data) || typeof data.id !== 'string' || data.status !== 'ready' || typeof data.chunks !== 'number') {
        throw new Error('The server returned an invalid indexing result.');
      }
      await loadSourceDocuments();
      setSelectedDocumentId(data.id);
      setSourceFile(null);
      setSourceFileInputVersion((version) => version + 1);
      setUploadStatus('ready');
      toast.success(`Source ready: ${data.chunks} passages indexed.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Source-document upload failed.';
      setUploadError(message);
      setUploadStatus('failed');
      toast.error(message);
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function extractCourseOutcomes() {
    setExtractingOutcomes(true);
    try {
      let text = sourceContent;
      if (selectedDocumentId) {
        const { data, error } = await supabase
          .from('document_chunks')
          .select('content')
          .eq('document_id', selectedDocumentId)
          .order('chunk_index');
        if (error) throw new Error(`Could not read the selected syllabus: ${error.message}`);
        const chunks = (data ?? []).filter((row): row is { content: string } => typeof row.content === 'string');
        text = [text, ...chunks.map((chunk) => chunk.content)].filter(Boolean).join('\n');
      }
      const outcomes = Array.from(text.matchAll(/\bCO\s*([1-6])\s*[:.)\-–]\s*([^\r\n]+)/gi), (match) => ({
        code: `CO${match[1]}`,
        statement: match[2].trim(),
      }));
      const unique = Array.from(new Map(outcomes.map((item) => [item.code, item])).values());
      if (!unique.length) {
        toast.error('No labeled CO1–CO6 statements were found in the pasted text or selected document.');
        return;
      }
      setVariable('course_outcomes', unique.map((item) => `${item.code}: ${item.statement}`).join('\n'));
      setVariable('course_outcome_codes', unique.map((item) => item.code).join(', '));
      toast.success(`Extracted ${unique.length} course outcome${unique.length === 1 ? '' : 's'}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not extract course outcomes.');
    } finally {
      setExtractingOutcomes(false);
    }
  }

  async function handleGenerate() {
    if (!profile || !selectedTemplate) return;
    if (!canGenerate) {
      toast.error(blueprintError ??
        (!difficultyValid ? 'Difficulty percentages must add up to 100%.' :
          !unitWeightageValid ? 'Custom unit weightages must provide one valid percentage per unique listed unit and total exactly 100%.' :
            !natureMixValid ? 'Question nature percentages must add up to exactly 100%.' :
              !pptSlideCountValid ? 'Slide count must be an integer from 5 to 30.' :
              'Complete the required course, topic, and planning fields before generating.'));
      return;
    }
    setGenerating(true);
    setResult(null);
    setQuizLink(null);
    setSources([]);
    setEvaluationWarning(null);

    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      const requestVariables = { ...variables };
      if (questionPaperMode) {
        requestVariables.syllabus = requestVariables.syllabus || sourceContent;
        requestVariables.institution_name = requestVariables.institution_name || profile?.institution || '';
        requestVariables.difficulty_mix = `Easy ${requestVariables.difficulty_easy}%, Medium ${requestVariables.difficulty_medium}%, Hard ${requestVariables.difficulty_hard}%`;
        requestVariables.pyq_text = requestVariables.pyq_mode === 'Ignore PYQs' ? '' : requestVariables.pyq_text || '';
      }

      const response = await fetch('/api/generate-and-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          template_type: selectedTemplate.template_type,
          system_prompt: selectedTemplate.system_prompt,
          target_language: language,
          variables: requestVariables,
          source_content: questionPaperMode && variables.pyq_mode !== 'Ignore PYQs' && variables.pyq_text?.trim()
            ? [sourceContent, `Previous Year Paper (${variables.pyq_mode}):\n${variables.pyq_text}`].filter(Boolean).join('\n\n')
            : sourceContent || undefined,
          use_documents: useDocuments,
          document_ids: useDocuments && selectedDocumentId ? [selectedDocumentId] : undefined,
          save_source: saveSource,
        }),
      });

      const data = await readJsonResponse(response, 'Generation failed');
      if (!isRecord(data) || !isGeneration(data.generation)) {
        throw new Error('The server returned an invalid generation response.');
      }
      setResult(data.generation);
      setSources(Array.isArray(data.sources) ? data.sources.filter(isSourceCitation) : []);
      setEvaluationWarning(typeof data.evaluation_warning === 'string' ? data.evaluation_warning : null);
      toast.success('Content generated.');

      // Refresh generations list
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setGenerating(false);
    }
  }

  async function handleCreateGoogleForm() {
    if (!result) return;
    setCreatingForm(true);
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;

      const response = await fetch('/api/google/forms-create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ generation_id: result.id, title: `${variables.topic?.trim() || TEMPLATE_TYPE_LABELS[result.template_type] || 'Generated'} Quiz` }),
      });

      const data = await readJsonResponse(response, 'Failed to create form');
      if (
        !isRecord(data) ||
        typeof data.student_quiz_link !== 'string' ||
        (typeof data.professor_results_link !== 'string' && data.professor_results_link !== null)
      ) {
        throw new Error('The server returned invalid Google Form links.');
      }
      setQuizLink({
        student_quiz_link: data.student_quiz_link,
        professor_results_link: typeof data.professor_results_link === 'string' ? data.professor_results_link : null,
      });
      toast.success(typeof data.warning === 'string' && data.warning ? `Google Form created. ${data.warning}` : 'Google Form created!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create form');
    } finally {
      setCreatingForm(false);
    }
  }

  async function handleExport(format: 'pdf' | 'docx' | 'pptx' | 'csv' | 'xlsx', section?: 'student_paper' | 'answer_key' | 'matrix') {
    if (!result) return;

    const toastId = toast.loading('Preparing download with diagrams and images...');
    try {
      const blocks = extractMermaidBlocks(result.generated_text ?? '');
      let diagrams = await Promise.all(blocks.map((code) => renderMermaidPng(code, 2)));
      const payloadSize = (items: Array<string | null>) => items.reduce((total, item) => total + (item?.length ?? 0), 0);
      // Stay under the ~4.5 MB serverless request limit: re-render smaller, then drop the largest diagrams.
      if (payloadSize(diagrams) > MAX_EXPORT_DIAGRAM_CHARS) diagrams = await Promise.all(blocks.map((code) => renderMermaidPng(code, 1)));
      while (payloadSize(diagrams) > MAX_EXPORT_DIAGRAM_CHARS) {
        const largest = diagrams.reduce((best, item, index) => ((item?.length ?? 0) > (diagrams[best]?.length ?? 0) ? index : best), 0);
        diagrams = diagrams.map((item, index) => (index === largest ? null : item));
      }
      const response = await fetch('/api/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generation_id: result.id, format, section, diagrams }),
      });
      if (!response.ok) {
        throw await readErrorResponse(response, 'Export failed');
      }

      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = section ? `question-paper-${section}-${result.id}.${format}` : `generation-${result.id}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 0);
      toast.success('Download ready', { id: toastId });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed', { id: toastId });
    }
  }

  return (
    <AppNav>
      <div className="space-y-6">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">Generate Content</h1>
            <Badge variant={draftSaveState === 'error' ? 'destructive' : 'outline'}>
              {draftSaveState === 'saving' ? 'Saving draft…' : draftSaveState === 'error' ? 'Draft save failed' : 'Draft saved locally'}
            </Badge>
          </div>
          <p className="mt-1 text-muted-foreground">Generate content grounded in your source documents, with passages cited for review.</p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
          {/* Configuration */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5 text-primary" /> Template Selection</CardTitle>
                <CardDescription>Choose a prompt template for your content type</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Template</Label>
                  <Select onValueChange={handleTemplateChange} value={selectedTemplate?.id}>
                    <SelectTrigger data-testid="template-select"><SelectValue placeholder="Select a template" /></SelectTrigger>
                    <SelectContent>
                      {(templates || []).map((t) => (
                        <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Target Language</Label>
                  <Select value={language} onValueChange={setLanguage}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(LANGUAGES || []).map((l) => (
                        <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {lessonPlanMode && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-primary" /> Lesson Plan Builder</CardTitle>
                  <CardDescription>University-ready plans that follow your selected scope and course outcomes.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2"><Label>Course Code</Label><Input value={variables.course_code ?? ''} onChange={(event) => setVariable('course_code', event.target.value)} placeholder="e.g., CSBS204" /></div>
                    <div className="space-y-2"><Label>Course Title</Label><Input value={variables.course_title ?? ''} onChange={(event) => setVariable('course_title', event.target.value)} placeholder="Course title" /></div>
                  </div>
                  <div className="space-y-2">
                    <Label>Topic / Session Focus</Label>
                    <Input value={variables.topic ?? ''} onChange={(event) => setVariable('topic', event.target.value)} placeholder="Topic or session focus" />
                  </div>
                  <div className="space-y-2">
                    <Label>Academic Level</Label>
                    <Input value={variables.academic_level ?? ''} onChange={(event) => setVariable('academic_level', event.target.value)} placeholder="e.g., B.Tech CSBS Sem 4, MBA Year 1, UG Year 2 — mixed coding background" />
                  </div>
                  <FormSelect label="Planning Scope" value={variables.planning_scope ?? LESSON_SCOPES[0]} options={LESSON_SCOPES} onChange={(value) => setVariable('planning_scope', value)} />
                  {variables.planning_scope === 'Single Session' && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Duration (15–240 minutes)</Label>
                        <Input type="number" min={15} max={240} value={variables.duration_minutes ?? '60'} onChange={(event) => setVariable('duration_minutes', event.target.value)} />
                        <div className="flex flex-wrap gap-1.5">
                          {['45', '50', '60', '90', '120'].map((duration) => <Button key={duration} type="button" size="sm" variant="outline" onClick={() => setVariable('duration_minutes', duration)}>{duration} min</Button>)}
                        </div>
                      </div>
                      <FormSelect label="Session Type" value={variables.session_type ?? SESSION_TYPES[0]} options={SESSION_TYPES} onChange={(value) => setVariable('session_type', value)} />
                    </div>
                  )}
                  {variables.planning_scope === 'Unit / Module Plan' && (
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="space-y-2 sm:col-span-3"><Label>Module Title</Label><Input value={variables.module_title ?? ''} onChange={(event) => setVariable('module_title', event.target.value)} /></div>
                      <div className="space-y-2"><Label>Sessions (2–20)</Label><Input type="number" min={2} max={20} value={variables.session_count ?? '4'} onChange={(event) => setVariable('session_count', event.target.value)} /></div>
                      <FormSelect label="Credits" value={variables.credits ?? '3 Credits'} options={['1 Credit', '2 Credits', '3 Credits', '4 Credits']} onChange={(value) => setVariable('credits', value)} />
                    </div>
                  )}
                  {variables.planning_scope === 'Full Semester Session Plan' && (
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="space-y-2"><Label>Total Weeks</Label><Input type="number" min={1} max={52} value={variables.total_weeks ?? '15'} onChange={(event) => setVariable('total_weeks', event.target.value)} /></div>
                      <div className="space-y-2"><Label>Sessions per Week</Label><Input type="number" min={1} max={7} value={variables.sessions_per_week ?? '3'} onChange={(event) => setVariable('sessions_per_week', event.target.value)} /></div>
                      <div className="space-y-2"><Label>Start Date (optional)</Label><Input type="date" value={variables.start_date ?? ''} onChange={(event) => setVariable('start_date', event.target.value)} /></div>
                    </div>
                  )}
                  {variables.planning_scope !== 'Single Session' && (
                    <FormSelect label="Session Type" value={variables.session_type ?? SESSION_TYPES[0]} options={SESSION_TYPES} onChange={(value) => setVariable('session_type', value)} />
                  )}
                  <details className="rounded-lg border border-border/60 p-4">
                    <summary className="cursor-pointer font-medium">Course Outcomes, Bloom&apos;s Taxonomy &amp; Assessment <span className="ml-2 text-xs font-normal text-muted-foreground">{variables.blooms_levels || 'Select cognitive levels'}</span></summary>
                    <div className="mt-4 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label>Course Outcomes (edit or add outcome statements)</Label>
                        <Button type="button" size="sm" variant="outline" disabled={extractingOutcomes} onClick={extractCourseOutcomes}>
                          {extractingOutcomes ? 'Extracting…' : 'Auto-extract COs from syllabus'}
                        </Button>
                      </div>
                      <MultiChoice label="Select required COs" options={COURSE_OUTCOMES} value={variables.course_outcome_codes ?? ''} onChange={(value) => setVariable('course_outcome_codes', value)} />
                      <Textarea value={variables.course_outcomes ?? ''} onChange={(event) => setVariable('course_outcomes', event.target.value)} placeholder="CO1: Describe key concepts&#10;CO2: Apply methods to solve problems" />
                      <MultiChoice label="Bloom&apos;s Levels" options={BLOOMS_LEVELS} value={variables.blooms_levels ?? ''} onChange={(value) => setVariable('blooms_levels', value)} />
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={() => setVariable('blooms_levels', 'BL2 - Understand (Explain / Summarize / Classify), BL3 - Apply (Solve / Demonstrate / Implement), BL4 - Analyze (Differentiate / Examine / Compare), BL5 - Evaluate (Critique / Justify / Assess)')}>NEP Higher-Order Default</Button>
                        <Button type="button" size="sm" variant="outline" onClick={() => setVariable('blooms_levels', BLOOMS_LEVELS.slice(0, 3).join(', '))}>Foundational</Button>
                        <Button type="button" size="sm" variant="outline" onClick={() => setVariable('blooms_levels', BLOOMS_LEVELS.slice(2).join(', '))}>Project / Design Studio</Button>
                      </div>
                      <FormSelect label="Pedagogy / Delivery Mode" value={variables.delivery_mode ?? DELIVERY_MODES[0]} options={DELIVERY_MODES} onChange={(value) => setVariable('delivery_mode', value)} />
                      <MultiChoice label="Assessment Methods" options={ASSESSMENT_METHODS} value={variables.assessment_methods ?? ''} onChange={updateAssessmentMethods} />
                      <div className="space-y-2"><Label>Assessment Note (optional)</Label><Input value={variables.assessment_notes ?? ''} onChange={(event) => setVariable('assessment_notes', event.target.value)} placeholder="e.g., 5 marks internal rubric" /></div>
                      <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                        <div><Label htmlFor="co-po-matrix">Include CO–PO/PSO Mapping Matrix</Label><p className="text-xs text-muted-foreground">Map selected COs against PO1–PO12 and PSO1–PSO3 with Low / Medium / High ratings.</p></div>
                        <Switch id="co-po-matrix" checked={variables.include_co_po_matrix === 'true'} onCheckedChange={(checked) => setVariable('include_co_po_matrix', String(checked))} />
                      </div>
                    </div>
                  </details>
                </CardContent>
              </Card>
            )}

            {questionPaperMode && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5 text-primary" /> Question Paper Blueprint</CardTitle>
                  <CardDescription>Set course details and validate the paper total before generation.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2"><Label>Course Code *</Label><Input value={variables.course_code ?? ''} onChange={(event) => setVariable('course_code', event.target.value)} placeholder="e.g., CSBS204" /></div>
                    <div className="space-y-2"><Label>Course Title *</Label><Input value={variables.course_title ?? ''} onChange={(event) => setVariable('course_title', event.target.value)} placeholder="Course title" /></div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormSelect label="Exam Type" value={variables.exam_type ?? EXAM_TYPES[0]} options={EXAM_TYPES} onChange={(value) => setVariable('exam_type', value)} />
                    <div className="space-y-2"><Label>Topic / Covered Units</Label><Input value={variables.topic ?? ''} onChange={(event) => setVariable('topic', event.target.value)} placeholder="Topics included in this exam" /></div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-2 sm:col-span-2"><Label>Institution / Department</Label><Input value={variables.institution_name ?? ''} onChange={(event) => setVariable('institution_name', event.target.value)} placeholder={profile?.institution || 'Institution name'} /></div>
                    <div className="space-y-2"><Label>Semester / Academic Year</Label><Input value={variables.semester_year ?? ''} onChange={(event) => setVariable('semester_year', event.target.value)} placeholder="e.g., Sem 4 · 2026–27" /></div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2"><Label>Maximum Marks (5–200)</Label><Input type="number" min={5} max={200} value={variables.max_marks ?? ''} onChange={(event) => setVariable('max_marks', event.target.value)} /></div>
                    <div className="space-y-2"><Label>Duration (minutes)</Label><Input type="number" min={15} max={240} value={variables.duration_minutes ?? ''} onChange={(event) => setVariable('duration_minutes', event.target.value)} /></div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2"><Label>Exam Date (optional)</Label><Input type="date" value={variables.exam_date ?? ''} onChange={(event) => setVariable('exam_date', event.target.value)} /></div>
                    <div className="space-y-2"><Label>General Instructions</Label><Input value={variables.general_instructions ?? ''} onChange={(event) => setVariable('general_instructions', event.target.value)} placeholder="Answer all compulsory questions; show working..." /></div>
                  </div>
                  <div className="space-y-2">
                    <Label>Start from an exam preset</Label>
                    <div className="flex flex-wrap gap-2">
                      {QUESTION_PAPER_PRESETS.map((preset) => (
                        <Button key={preset.label} type="button" size="sm" variant="outline" onClick={() => {
                          setVariable('max_marks', String(preset.maxMarks));
                          setVariable('duration_minutes', String(preset.durationMinutes));
                          setVariable('blueprint', JSON.stringify(preset.sections));
                        }}>{preset.label}</Button>
                      ))}
                    </div>
                  </div>
                  <div className={`rounded-lg border p-3 text-sm font-medium ${blueprintError ? 'border-destructive/40 bg-destructive/5 text-destructive' : 'border-accent/30 bg-accent/5 text-accent'}`} role="status">
                    Target: {variables.max_marks || '—'} marks | Blueprint: {parsedBlueprintSections && !('error' in parsedBlueprintSections) ? getBlueprintTotal(parsedBlueprintSections.sections) : '—'} marks
                    {blueprintError && <p className="mt-1 font-normal">{blueprintError}</p>}
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between"><h3 className="font-semibold">Section Blueprint</h3><Button type="button" variant="outline" size="sm" onClick={() => {
                      const current = parsedBlueprintSections && !('error' in parsedBlueprintSections) ? parsedBlueprintSections.sections : [];
                      setVariable('blueprint', JSON.stringify([...current, { section_label: `Section ${String.fromCharCode(65 + current.length)}`, question_type: QUESTION_TYPES[0], total_questions_shown: 1, questions_to_attempt: 1, marks_per_question: 1, choice_rule: 'All Compulsory', allow_subparts: false }]));
                    }}>Add section</Button></div>
                    {questionPaperSections.map((item, index) => (
                      <div key={`${item.section_label}-${index}`} className="space-y-3 rounded-lg border border-border/60 p-3">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium">{item.section_label}</p>
                          <div className="flex gap-1">
                            <Button type="button" variant="ghost" size="icon" aria-label={`Move ${item.section_label} up`} disabled={index === 0} onClick={() => moveQuestionPaperSection(index, -1)}><ChevronUp className="h-4 w-4" /></Button>
                            <Button type="button" variant="ghost" size="icon" aria-label={`Move ${item.section_label} down`} disabled={index === questionPaperSections.length - 1} onClick={() => moveQuestionPaperSection(index, 1)}><ChevronDown className="h-4 w-4" /></Button>
                          </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-2"><Label>Section Label</Label><Input value={item.section_label} onChange={(event) => updateQuestionPaperSection(index, { section_label: event.target.value })} /></div>
                          <FormSelect label="Question Type" value={item.question_type} options={QUESTION_TYPES} onChange={(value) => updateQuestionPaperSection(index, { question_type: value })} />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-3">
                          <div className="space-y-2"><Label>Shown (Y)</Label><Input type="number" min={1} value={item.total_questions_shown} onChange={(event) => updateQuestionPaperSection(index, { total_questions_shown: Number(event.target.value) })} /></div>
                          <div className="space-y-2"><Label>Attempt (X)</Label><Input type="number" min={1} max={item.total_questions_shown} value={item.questions_to_attempt} onChange={(event) => updateQuestionPaperSection(index, { questions_to_attempt: Number(event.target.value) })} /></div>
                          <div className="space-y-2"><Label>Marks / Question</Label><Input type="number" min={0.5} step={0.5} value={item.marks_per_question} onChange={(event) => updateQuestionPaperSection(index, { marks_per_question: Number(event.target.value) })} /></div>
                        </div>
                        <div className="flex flex-wrap items-end gap-3">
                          <div className="min-w-[220px] flex-1"><FormSelect label="Choice Rule" value={item.choice_rule} options={CHOICE_RULES} onChange={(value) => updateQuestionPaperSection(index, { choice_rule: value as QuestionPaperSection['choice_rule'], questions_to_attempt: value === 'All Compulsory' ? item.total_questions_shown : item.questions_to_attempt })} /></div>
                          <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={item.allow_subparts} onChange={(event) => updateQuestionPaperSection(index, { allow_subparts: event.target.checked })} className="accent-primary" /> Allow subparts</label>
                          <Button type="button" variant="ghost" size="sm" disabled={questionPaperSections.length <= 1} onClick={() => setVariable('blueprint', JSON.stringify(questionPaperSections.filter((_, currentIndex) => currentIndex !== index)))}>Remove</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-3">
                    <h3 className="font-semibold">Difficulty Mix</h3>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {(['easy', 'medium', 'hard'] as const).map((level) => <div key={level} className="space-y-2"><Label className="capitalize">{level} (%)</Label><Input type="number" min={0} max={100} value={variables[`difficulty_${level}`] ?? ''} onChange={(event) => setVariable(`difficulty_${level}`, event.target.value)} /></div>)}
                    </div>
                    <p className={`text-sm ${difficultyValid ? 'text-muted-foreground' : 'text-destructive'}`}>Difficulty total: {difficultyTotal}% {difficultyValid ? '· Valid' : '· Must equal 100%'}</p>
                    {!difficultyValid && <Button type="button" size="sm" variant="outline" onClick={() => {
                      const values = difficultyValues.map((value) => Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0);
                      const total = values.reduce((sum, value) => sum + value, 0);
                      const normalized = total ? values.map((value) => Math.floor(value * 100 / total)) : [30, 50, 20];
                      if (total) normalized[2] += 100 - normalized.reduce((sum, value) => sum + value, 0);
                      ['easy', 'medium', 'hard'].forEach((level, index) => setVariable(`difficulty_${level}`, String(normalized[index])));
                    }}>Normalize to 100%</Button>}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2"><Label>Unit Coverage</Label><Input value={variables.unit_coverage ?? ''} onChange={(event) => {
                      const value = event.target.value;
                      setVariable('unit_coverage', value);
                      if (variables.unit_weightage_mode === 'Custom % per Unit') {
                        const count = value.split(',').map((unit) => unit.trim()).filter(Boolean).length;
                        if ((variables.unit_weights ?? '').split(',').length !== count) setVariable('unit_weights', equalUnitWeights(count).join(', '));
                      }
                    }} placeholder="Unit 1, Unit 2, Unit 3" /></div>
                    <FormSelect label="Number of Sets" value={variables.set_count ?? '1'} options={['1', '2', '3']} onChange={(value) => setVariable('set_count', value)} />
                  </div>
                  <FormSelect label="Unit Weightage" value={variables.unit_weightage_mode ?? 'Equal Weightage'} options={['Equal Weightage', 'Custom % per Unit']} onChange={(value) => setVariable('unit_weightage_mode', value)} />
                  {variables.unit_weightage_mode === 'Custom % per Unit' && (
                    <div className="space-y-2">
                      <div className="grid gap-3 sm:grid-cols-5">
                        {unitNames.map((unit, index) => <div key={`${unit}-${index}`} className="space-y-1"><Label>{unit} (%)</Label><Input type="number" min={0} max={100} value={Number.isFinite(unitWeights[index]) ? unitWeights[index] : ''} onChange={(event) => {
                          const next = [...unitWeights];
                          next[index] = Number(event.target.value);
                          setVariable('unit_weights', next.join(', '));
                        }} /></div>)}
                      </div>
                      <p className={`text-sm ${unitWeightageValid ? 'text-muted-foreground' : 'text-destructive'}`}>Unit weightage total: {unitWeights.reduce((total, value) => total + (Number.isFinite(value) ? value : 0), 0)}% {unitWeightageValid ? '· Valid' : `· ${unitNames.length} unit${unitNames.length === 1 ? '' : 's'} must total 100%`}</p>
                    </div>
                  )}
                  {variables.set_count !== '1' && (
                    <FormSelect label="Multi-Set Mode" value={variables.multi_set_mode ?? 'Parallel Equivalent Sets'} options={['Parallel Equivalent Sets', 'Shuffled Order']} onChange={(value) => setVariable('multi_set_mode', value)} />
                  )}
                  <FormSelect label="Previous-Year Paper Mode" value={variables.pyq_mode ?? 'Ignore PYQs'} options={['Ignore PYQs', 'Block Exact Repeats', 'Variation Mode']} onChange={(value) => setVariable('pyq_mode', value)} />
                  {variables.pyq_mode !== 'Ignore PYQs' && (
                    <div className="space-y-2"><Label>Previous-Year Paper Text (optional)</Label><Textarea value={variables.pyq_text ?? ''} onChange={(event) => setVariable('pyq_text', event.target.value)} placeholder="Paste previous-year questions to avoid exact repeats or create variations." /></div>
                  )}
                  <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                    <div><Label htmlFor="nature-mix">Use Question Nature Mix</Label><p className="text-xs text-muted-foreground">Optional strict distribution across theory, numerical, and applied questions.</p></div>
                    <Switch id="nature-mix" checked={variables.nature_mix_enabled === 'true'} onCheckedChange={(checked) => setVariable('nature_mix_enabled', String(checked))} />
                  </div>
                  {variables.nature_mix_enabled === 'true' && (
                    <div className="space-y-2">
                      <div className="grid gap-3 sm:grid-cols-3">
                        {['Theory', 'Numerical / Problem-Solving', 'Case / Applied'].map((nature, index) => {
                          const values = (variables.nature_mix ?? '').split(',').map((item) => Number(item.trim()));
                          return <div key={nature} className="space-y-1"><Label>{nature} (%)</Label><Input type="number" min={0} max={100} value={values[index] ?? 0} onChange={(event) => {
                            values[index] = Number(event.target.value);
                            setVariable('nature_mix', values.join(', '));
                          }} /></div>;
                        })}
                      </div>
                      <p className={`text-sm ${natureMixValid ? 'text-muted-foreground' : 'text-destructive'}`}>Nature mix total: {natureMixValues.reduce((total, value) => total + (Number.isFinite(value) ? value : 0), 0)}% {natureMixValid ? '· Valid' : '· Must equal 100%'}</p>
                    </div>
                  )}
                  <MultiChoice label="Course Outcomes to require" options={COURSE_OUTCOMES} value={variables.course_outcome_codes ?? ''} onChange={(value) => setVariable('course_outcome_codes', value)} />
                  <div className="space-y-2"><Label>Course Outcome Statements (optional)</Label><Textarea value={variables.course_outcomes ?? ''} onChange={(event) => setVariable('course_outcomes', event.target.value)} placeholder="CO1: ...&#10;CO2: ..." /></div>
                  <MultiChoice label="Bloom&apos;s Levels" options={QUESTION_BLOOMS_LEVELS} value={variables.blooms_levels ?? ''} onChange={(value) => setVariable('blooms_levels', value)} />
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => {
                      setVariable('blooms_levels', 'BL1 - Remember, BL2 - Understand, BL3 - Apply, BL4 - Analyze, BL5 - Evaluate, BL6 - Create');
                      setVariable('blooms_targets', 'BL1=15%, BL2=15%, BL3=25%, BL4=25%, BL5=10%, BL6=10%');
                    }}>Balanced NEP Mix</Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => {
                      setVariable('blooms_levels', 'BL3 - Apply, BL4 - Analyze, BL5 - Evaluate, BL6 - Create');
                      setVariable('blooms_targets', '');
                    }}>Higher-Order Focus</Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => {
                      const selected = (variables.blooms_levels ?? '').split(',').map((level) => level.trim()).filter(Boolean);
                      const base = selected.length ? Math.floor(100 / selected.length) : 0;
                      setVariable('blooms_targets', selected.map((level, index) => `${level.slice(0, 3)}=${base + (index === selected.length - 1 ? 100 - base * selected.length : 0)}%`).join(', '));
                    }}>Equal Split Across Selected</Button>
                  </div>
                  <div className="space-y-2"><Label>Bloom&apos;s Target Percentages (optional; total 100%)</Label><Input value={variables.blooms_targets ?? ''} onChange={(event) => setVariable('blooms_targets', event.target.value)} placeholder="BL1=15%, BL2=15%, BL3=25%, BL4=25%, BL5=10%, BL6=10%" /></div>
                </CardContent>
              </Card>
            )}

            {pptMode && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" /> Presentation Board</CardTitle>
                  <CardDescription>Control lecture type, length, teaching density, presenter notes, and visual approach.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2"><Label>Slide Count (5–30)</Label><Input type="number" min={5} max={30} step={1} value={variables.num_slides ?? ''} onChange={(event) => setVariable('num_slides', event.target.value)} /></div>
                    <FormSelect label="Lecture Type" value={variables.lecture_type ?? 'Core Theory'} options={['Core Theory', 'Worked Examples', 'Case Studies', 'Seminar Discussion', 'Project-Based Learning', 'Lab / Practical']} onChange={(value) => setVariable('lecture_type', value)} />
                    <FormSelect label="Content Density" value={variables.content_density ?? 'Balanced (4-6 bullets)'} options={['Light (3-4 bullets)', 'Balanced (4-6 bullets)', 'Dense (6-8 bullets)']} onChange={(value) => setVariable('content_density', value)} />
                    <FormSelect label="Visual Strategy" value={variables.visual_strategy ?? 'Balanced visuals'} options={['Visual-rich slides', 'Balanced visuals', 'Text-first slides']} onChange={(value) => setVariable('visual_strategy', value)} />
                  </div>
                  <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                    <div><Label htmlFor="speaker-notes">Include Presenter Notes</Label><p className="text-xs text-muted-foreground">Add substantive teaching notes to each slide.</p></div>
                    <Switch id="speaker-notes" checked={variables.include_speaker_notes === 'true'} onCheckedChange={(checked) => setVariable('include_speaker_notes', String(checked))} />
                  </div>
                  {!pptSlideCountValid && <p role="alert" className="text-sm text-destructive">Choose an integer slide count between 5 and 30.</p>}
                </CardContent>
              </Card>
            )}

            {selectedTemplate && !lessonPlanMode && !questionPaperMode && !pptMode && (selectedTemplate.variables as string[]).length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" /> Template Variables</CardTitle>
                  <CardDescription>Fill in the dynamic fields for this template</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {((selectedTemplate.variables as string[]) || []).map((v) => (
                    <div key={v} className="space-y-2">
                      <Label className="capitalize">{v.replace(/_/g, ' ')}</Label>
                      <Input
                        value={variables[v] || ''}
                        onChange={(e) => setVariables({ ...variables, [v]: e.target.value })}
                        placeholder={`Enter ${v.replace(/_/g, ' ')}`}
                      />
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Globe className="h-5 w-5 text-primary" /> {questionPaperMode ? 'Syllabus & Reference Sources' : 'Reference Sources'}</CardTitle>
                <CardDescription>{questionPaperMode ? 'Provide syllabus text or retrieve relevant passages from your uploaded course library.' : 'Retrieve relevant passages from your uploaded library and optionally add pasted reference text.'}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/50 p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="use-documents">Use my uploaded source library</Label>
                  <p className="text-xs text-muted-foreground">Semantic search selects the passages most relevant to your topic.</p>
                </div>
                <Switch id="use-documents" checked={useDocuments} onCheckedChange={setUseDocuments} />
              </div>
              {useDocuments && (
                <div className="space-y-2">
                  <Label htmlFor="source-document-select">Saved source document</Label>
                  <select id="source-document-select" value={selectedDocumentId} onChange={(event) => setSelectedDocumentId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="">Search all my ready documents</option>
                    {sourceDocuments.filter((document) => document.status === 'ready').map((document) => (
                      <option key={document.id} value={document.id}>{document.title} ({document.chunk_count} passages)</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-3 rounded-lg border border-dashed border-border p-4">
                <div className="space-y-1">
                  <Label htmlFor="source-document-upload">Upload PDF, DOCX, TXT, or Markdown</Label>
                  <p className="text-xs text-muted-foreground">Files are indexed in your private source library and remain available for later drafts.</p>
                </div>
                <Input
                  key={sourceFileInputVersion}
                  id="source-document-upload"
                  type="file"
                  accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
                  onChange={(event) => {
                    setSourceFile(event.target.files?.[0] ?? null);
                    setUploadStatus('idle');
                    setUploadError(null);
                  }}
                  aria-label="Select syllabus or source file"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" variant="outline" onClick={uploadSourceDocument} disabled={!sourceFile || uploadStatus === 'uploading' || uploadStatus === 'indexing'} className="gap-2">
                    {uploadStatus === 'uploading' || uploadStatus === 'indexing' ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookOpen className="h-4 w-4" />}
                    {uploadStatus === 'uploading' ? 'Uploading…' : uploadStatus === 'indexing' ? 'Indexing…' : 'Upload & index source'}
                  </Button>
                  {uploadStatus !== 'idle' && (
                    <span role="status" aria-live="polite" className={`text-sm ${uploadStatus === 'failed' ? 'text-destructive' : 'text-muted-foreground'}`}>
                      {uploadStatus === 'ready' ? 'Ready' : uploadStatus === 'failed' ? `Failed: ${uploadError}` : uploadStatus === 'indexing' ? 'Indexing' : 'Uploading'}
                    </span>
                  )}
                  {uploadStatus === 'failed' && sourceFile && (
                    <Button type="button" variant="ghost" size="sm" onClick={uploadSourceDocument}>Retry</Button>
                  )}
                </div>
              </div>
              <Button asChild type="button" variant="outline" className="gap-2">
              <Link href="/professor/share"><BookOpen className="h-4 w-4" /> Upload or manage syllabus documents</Link>
              </Button>
              <Textarea
                value={sourceContent}
                onChange={(e) => setSourceContent(e.target.value)}
                placeholder={questionPaperMode ? 'Paste syllabus, covered units, or course material...' : 'Paste reference material, textbook excerpts, or any source text...'}
                className="min-h-[120px]"
              />
              <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/50 p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="save-source">Save pasted source with this generation</Label>
                  <p className="text-xs text-muted-foreground">When off, pasted text is only used for this request and is not saved in its record.</p>
                </div>
                <Switch id="save-source" checked={saveSource} onCheckedChange={setSaveSource} />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/50 p-4">
                <p className="text-xs text-muted-foreground">Pasted text is sent to the configured AI provider (Gemini or OpenAI) for this request. Check your provider account’s data-retention settings.</p>
              </div>
              </CardContent>
            </Card>

            <Button data-testid="generate-button" onClick={handleGenerate} disabled={!canGenerate} className="w-full gap-2" size="lg">
              {generating ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Generating & estimating scores...</>
              ) : (
                <><Sparkles className="h-4 w-4" /> Generate Grounded Content</>
              )}
            </Button>
          </div>

          {/* Results */}
          <div className="space-y-6">
            {generating && (
              <Card className="border-primary/20">
                <CardContent className="flex flex-col items-center justify-center py-16">
                  <Loader2 className="mb-4 h-10 w-10 animate-spin text-primary" />
                  <p className="font-medium">Generating content...</p>
                  <p className="text-sm text-muted-foreground">Searching sources and preparing a cited response</p>
                </CardContent>
              </Card>
            )}

            {!generating && !result && (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                  <Brain className="mb-3 h-10 w-10 text-muted-foreground/50" />
                  <p className="text-muted-foreground">Your generated content will appear here</p>
                </CardContent>
              </Card>
            )}

            {result && (
              <>
                <Card className="border-accent/20">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-accent" /> Retrieved Sources</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {sources.length ? sources.map((source) => (
                      <div key={`${source.document_id}-${source.chunk_index}`} className="rounded-lg border border-border/60 bg-muted/30 p-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-medium">[{source.reference}] {source.title} · passage {source.chunk_index + 1}</p>
                          <Badge variant="outline">{Math.round(source.similarity * 100)}% match</Badge>
                        </div>
                        <p className="mt-2 text-sm text-muted-foreground">{source.excerpt}{source.excerpt.length >= 360 ? '…' : ''}</p>
                      </div>
                    )) : (
                      <p className="text-sm text-muted-foreground">
                        {useDocuments || sourceContent.trim()
                          ? 'No sufficiently relevant source passages were found. Review the response carefully before using it.'
                          : 'No source documents were selected. This response is not grounded in your course materials.'}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">Similarity is a retrieval signal, not a fact-check or accuracy score. Review citations against the original material.</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between gap-3">
                      <span>Grounding review</span>
                      <Badge variant={result.grounding_status === 'sourced' ? 'default' : 'outline'}>
                        {result.grounding_status === 'sourced' ? 'Sourced' : result.grounding_status === 'partial' ? 'Mixed' : 'External'}
                        {typeof result.grounding_percentage === 'number' ? ` · ${result.grounding_percentage}%` : ''}
                      </Badge>
                    </CardTitle>
                    <CardDescription>Each badge requires an inline citation linked to a retrieved chunk with similarity ≥72%. This is retrieval evidence, not a fact-check.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {(result.grounding_summary?.sections ?? []).map((section) => {
                      const matchingSources = (result.source_citations ?? []).filter((source) => section.source_references.includes(source.reference));
                      return (
                        <details key={section.index} className="rounded-lg border border-border/60 p-3">
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm">
                            <span className="min-w-0 truncate font-medium">{section.label}</span>
                            <Badge variant={section.status === 'sourced' ? 'default' : 'outline'}>{section.status === 'sourced' ? 'Sourced' : 'External'}</Badge>
                          </summary>
                          {matchingSources.length > 0 && (
                            <div className="mt-3 space-y-2 border-t pt-3">
                              {matchingSources.map((source) => (
                                <div key={`${source.document_id}-${source.chunk_index}`} className="text-xs text-muted-foreground">
                                  <p className="font-medium text-foreground">[{source.reference}] {source.title} · {Math.round(source.similarity * 100)}% match</p>
                                  <p className="mt-1">{source.excerpt}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </details>
                      );
                    })}
                    {!result.grounding_summary?.sections.length && <p className="text-sm text-muted-foreground">Grounding details are unavailable for this saved output.</p>}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Model-estimated rubric scores</CardTitle>
                    <CardDescription>Guidance only — not an official NEP assessment or independent fact-check.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {evaluationWarning && (
                      <p role="status" data-testid="evaluation-warning" className="mb-3 text-sm text-amber-700">Scores could not be calculated: {evaluationWarning}</p>
                    )}
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="rounded-lg border p-3">
                        <p className="text-sm text-muted-foreground">NEP 2020 alignment estimate (0–100)</p>
                        <p data-testid="score-nep" className="text-xl font-semibold">{formatNepScore(result.nep_confidence)}</p>
                      </div>
                      <div className="rounded-lg border p-3">
                        <p className="text-sm text-muted-foreground">Evidence risk estimate (0–100, higher is riskier)</p>
                        <p data-testid="score-evidence-risk" className="text-xl font-semibold">{formatEvidenceRisk(result.hallucination_index)}</p>
                        {result.hallucination_index == null && !evaluationWarning && (
                          <p className="text-xs text-muted-foreground">Only estimated when source passages were retrieved.</p>
                        )}
                      </div>
                      <div className="rounded-lg border p-3">
                        <p className="text-sm text-muted-foreground">Content quality estimate (0–10)</p>
                        <p data-testid="score-quality" className="text-xl font-semibold">{formatQualityScore(result.quality_rating)}</p>
                      </div>
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">{SCORE_DISCLAIMER} Verify important claims and citations against primary sources.</p>
                  </CardContent>
                </Card>

                {/* Generated Content */}
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5 text-primary" /> {result.template_type === 'question_paper' ? 'Generated Exam Board' : result.template_type === 'lesson_plan' ? 'Generated Lesson Plan Board' : 'Generated Content'}</CardTitle>
                      <div className="flex items-center gap-2">
                        <Badge>{language}</Badge>
                        <Button size="sm" variant="outline" onClick={() => {
                          if (editingOutput) {
                            setEditedOutput(result.generated_text ?? '');
                            setEditingOutput(false);
                            setOutputSaveError(null);
                          } else {
                            setEditedOutput(result.generated_text ?? '');
                            setOutputSaveError(null);
                            setEditingOutput(true);
                          }
                        }}>{editingOutput ? 'Cancel edit' : 'Edit output'}</Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {editingOutput ? (
                      <div className="space-y-2">
                        <Textarea aria-label="Edit generated content" className="min-h-[480px] font-mono text-sm" value={editedOutput} onChange={(event) => setEditedOutput(event.target.value)} />
                        <p role={outputSaveError ? 'alert' : 'status'} className={`text-xs ${outputSaveError ? 'text-destructive' : 'text-muted-foreground'}`}>
                          {outputSaveError ? `Autosave failed: ${outputSaveError}` : savingOutput ? 'Saving changes…' : 'Changes autosave to your account.'}
                        </p>
                      </div>
                    ) : (
                      <div className="max-h-[640px] overflow-y-auto rounded-lg border border-border/60 bg-muted/30 p-4">
                        {result.template_type === 'quiz'
                          ? <pre className="whitespace-pre-wrap text-sm">{result.generated_text}</pre>
                          : <GeneratedContent text={result.generated_text ?? ''} />}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Actions */}
                <div className="flex flex-wrap gap-3">
                  {result.template_type === 'quiz' && (
                    <Button data-testid="create-google-form-button" onClick={handleCreateGoogleForm} disabled={creatingForm} className="gap-2">
                      {creatingForm ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
                      Create Google Form
                    </Button>
                  )}
                  {result.template_type === 'question_paper' ? (
                    <>
                      <Button variant="outline" onClick={() => handleExport('pdf', 'student_paper')} className="gap-2"><Download className="h-4 w-4" /> Student Paper PDF</Button>
                      <Button variant="outline" onClick={() => handleExport('docx', 'student_paper')} className="gap-2"><Download className="h-4 w-4" /> Student Paper DOCX</Button>
                      <Button variant="outline" onClick={() => handleExport('pdf', 'answer_key')} className="gap-2"><Download className="h-4 w-4" /> Answer Key PDF</Button>
                      <Button variant="outline" onClick={() => handleExport('docx', 'answer_key')} className="gap-2"><Download className="h-4 w-4" /> Answer Key DOCX</Button>
                      <Button variant="outline" onClick={() => handleExport('csv', 'matrix')} className="gap-2"><Download className="h-4 w-4" /> Matrix CSV</Button>
                      <Button variant="outline" onClick={() => handleExport('xlsx', 'matrix')} className="gap-2"><Download className="h-4 w-4" /> Matrix XLSX</Button>
                    </>
                  ) : (
                    <>
                      <Button variant="outline" data-testid="export-pdf-button" onClick={() => handleExport('pdf')} className="gap-2"><Download className="h-4 w-4" /> PDF</Button>
                      <Button variant="outline" data-testid="export-docx-button" onClick={() => handleExport('docx')} className="gap-2"><Download className="h-4 w-4" /> DOCX</Button>
                      <Button variant="outline" data-testid="export-pptx-button" onClick={() => handleExport('pptx')} className="gap-2"><Download className="h-4 w-4" /> PPTX</Button>
                    </>
                  )}
                  {result.template_type === 'lesson_plan' && (
                    <Button variant="outline" onClick={() => handleHandoff('question_paper')}>Build Question Paper from This Plan</Button>
                  )}
                  {result.template_type === 'question_paper' && (
                    <Button variant="outline" onClick={() => handleHandoff('lesson_plan')}>Create Lesson Plan from This Paper</Button>
                  )}
                </div>

                {quizLink && (
                  <Card className="border-accent/20 bg-accent/5">
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-5 w-5 text-accent" />
                        <p className="font-semibold text-accent">Google Form Created Successfully</p>
                      </div>
                      <div className="space-y-2">
                        <div>
                          <Label className="text-xs">Student Quiz Link</Label>
                          <a href={quizLink.student_quiz_link} target="_blank" rel="noopener noreferrer" className="block text-sm text-primary hover:underline break-all">
                            {quizLink.student_quiz_link}
                          </a>
                        </div>
                        <div>
                          <Label className="text-xs">Professor Results Link</Label>
                          {quizLink.professor_results_link ? (
                            <a href={quizLink.professor_results_link} target="_blank" rel="noopener noreferrer" className="block text-sm text-primary hover:underline break-all">
                              {quizLink.professor_results_link}
                            </a>
                          ) : (
                            <p className="text-sm text-muted-foreground">The publishing service did not return an editor link.</p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </AppNav>
  );
}
