'use client';

import { useEffect, useState } from 'react';
import { AppNav } from '@/components/app-nav';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase/client';
import { BookOpenCheck, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

type QuestionBankItem = {
  id: string;
  professor_id: string;
  course_code: string;
  question_text: string;
  question_type: string;
  unit: string;
  marks: number;
  co_code: string;
  blooms_level: string;
  difficulty: string;
  created_at: string;
};

const QUESTION_TYPES = ['MCQ', 'True / False', 'Short Answer', 'Long / Descriptive', 'Numerical / Problem-Solving', 'Case Study', 'Code / Algorithm', 'Diagram / Labeling'];

export default function QuestionBankPage() {
  const { profile } = useAuth();
  const [items, setItems] = useState<QuestionBankItem[]>([]);
  const [courseCode, setCourseCode] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [questionType, setQuestionType] = useState(QUESTION_TYPES[2]);
  const [unit, setUnit] = useState('');
  const [marks, setMarks] = useState('2');
  const [coCode, setCoCode] = useState('CO1');
  const [bloomsLevel, setBloomsLevel] = useState('BL2');
  const [difficulty, setDifficulty] = useState('Medium');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const { data, error } = await supabase.from('question_bank').select('*').eq('professor_id', profile.id).order('created_at', { ascending: false }).limit(500);
          if (!active) return;
          if (error) setLoadError(error.message);
          else setItems((data ?? []) as QuestionBankItem[]);
        } catch (error) {
          if (active) setLoadError(error instanceof Error ? error.message : 'Question bank could not be loaded.');
        } finally {
          if (active) setLoading(false);
        }
      })();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [profile]);

  async function addQuestion(event: React.FormEvent) {
    event.preventDefault();
    if (!profile) return;
    const markValue = Number(marks);
    if (!Number.isFinite(markValue) || markValue <= 0 || markValue > 100) {
      toast.error('Marks must be greater than 0 and no more than 100.');
      return;
    }
    setSaving(true);
    const { data, error } = await supabase.from('question_bank').insert({
      professor_id: profile.id,
      course_code: courseCode.trim(),
      question_text: questionText.trim(),
      question_type: questionType,
      unit: unit.trim(),
      marks: markValue,
      co_code: coCode.trim(),
      blooms_level: bloomsLevel,
      difficulty,
    }).select('*').single();
    if (error) {
      toast.error(error.code === '23505' ? 'This exact question is already saved for the course.' : `Could not save this question. ${error.message}`);
    } else if (data) {
      setItems((current) => [data as QuestionBankItem, ...current]);
      setQuestionText('');
      toast.success('Question saved to your bank.');
    } else {
      toast.error('The question save returned no record.');
    }
    setSaving(false);
  }

  async function removeQuestion(item: QuestionBankItem) {
    if (!window.confirm('Remove this question from your bank?')) return;
    const { error } = await supabase.from('question_bank').delete().eq('id', item.id).eq('professor_id', profile?.id ?? '');
    if (error) {
      toast.error(`Could not remove this question. ${error.message}`);
      return;
    }
    setItems((current) => current.filter((question) => question.id !== item.id));
    toast.success('Question removed.');
  }

  const normalizedSearch = search.trim().toLowerCase();
  const filtered = items.filter((item) => `${item.course_code} ${item.question_text} ${item.unit} ${item.co_code} ${item.blooms_level}`.toLowerCase().includes(normalizedSearch));

  return (
    <AppNav>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Question Bank</h1>
          <p className="mt-1 text-muted-foreground">Save course questions for reuse and exact-repeat checks in future paper sets.</p>
        </div>
        <div className="grid gap-6 xl:grid-cols-[minmax(320px,0.8fr)_minmax(0,1.2fr)]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Plus className="h-5 w-5 text-primary" /> Add a Question</CardTitle>
              <CardDescription>Question text stays private to your professor account.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={addQuestion}>
                <div className="space-y-2"><Label htmlFor="bank-course">Course Code</Label><Input id="bank-course" value={courseCode} onChange={(event) => setCourseCode(event.target.value)} maxLength={80} required /></div>
                <div className="space-y-2"><Label htmlFor="bank-question">Question</Label><Textarea id="bank-question" value={questionText} onChange={(event) => setQuestionText(event.target.value)} minLength={10} maxLength={8000} rows={5} required /></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2"><Label htmlFor="bank-type">Question Type</Label><select id="bank-type" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={questionType} onChange={(event) => setQuestionType(event.target.value)}>{QUESTION_TYPES.map((type) => <option key={type}>{type}</option>)}</select></div>
                  <div className="space-y-2"><Label htmlFor="bank-marks">Marks</Label><Input id="bank-marks" type="number" min={0.5} max={100} step={0.5} value={marks} onChange={(event) => setMarks(event.target.value)} required /></div>
                  <div className="space-y-2"><Label htmlFor="bank-unit">Unit</Label><Input id="bank-unit" value={unit} onChange={(event) => setUnit(event.target.value)} placeholder="Unit 1" /></div>
                  <div className="space-y-2"><Label htmlFor="bank-co">Course Outcome</Label><Input id="bank-co" value={coCode} onChange={(event) => setCoCode(event.target.value)} maxLength={20} /></div>
                  <div className="space-y-2"><Label htmlFor="bank-bloom">Bloom Level</Label><select id="bank-bloom" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={bloomsLevel} onChange={(event) => setBloomsLevel(event.target.value)}>{['BL1', 'BL2', 'BL3', 'BL4', 'BL5', 'BL6'].map((level) => <option key={level}>{level}</option>)}</select></div>
                  <div className="space-y-2"><Label htmlFor="bank-difficulty">Difficulty</Label><select id="bank-difficulty" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>{['Easy', 'Medium', 'Hard'].map((level) => <option key={level}>{level}</option>)}</select></div>
                </div>
                <Button type="submit" className="w-full gap-2" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Save Question</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><BookOpenCheck className="h-5 w-5 text-primary" /> Saved Questions ({filtered.length})</CardTitle>
              <CardDescription>Exact duplicates are prevented per course code.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input aria-label="Search question bank" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search course, unit, CO, or question" />
              {loadError && <p role="alert" className="text-sm text-destructive">Could not load the question bank: {loadError}</p>}
              {loading ? <p className="text-sm text-muted-foreground"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Loading questions…</p> : null}
              {!loading && !loadError && !filtered.length && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No saved questions yet. Add one to start building your reusable bank.</p>}
              <div className="max-h-[720px] space-y-3 overflow-y-auto">
                {filtered.map((item) => (
                  <article key={item.id} className="rounded-xl border border-border/70 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap gap-2"><Badge>{item.course_code}</Badge><Badge variant="outline">{item.marks} marks</Badge><Badge variant="outline">{item.difficulty}</Badge><Badge variant="outline">{item.blooms_level}</Badge></div>
                      <Button size="icon" variant="ghost" aria-label="Remove question" onClick={() => removeQuestion(item)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-sm">{item.question_text}</p>
                    <p className="mt-2 text-xs text-muted-foreground">{item.question_type}{item.unit ? ` · ${item.unit}` : ''}{item.co_code ? ` · ${item.co_code}` : ''}</p>
                  </article>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppNav>
  );
}
