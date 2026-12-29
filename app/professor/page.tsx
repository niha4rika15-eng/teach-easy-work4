'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppNav } from '@/components/app-nav';
import { useAuth } from '@/lib/auth-context';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase/client';
import { FileText, Brain, BarChart3, ArrowRight, TrendingUp, Globe } from 'lucide-react';
import { Generation, QuizForm, TEMPLATE_TYPE_LABELS } from '@/lib/types';
import { averageScore, formatNepScore, formatQualityScore, NOT_EVALUATED } from '@/lib/scores';

export default function ProfessorDashboard() {
  const { profile } = useAuth();
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [quizzes, setQuizzes] = useState<QuizForm[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [generationLoadError, setGenerationLoadError] = useState<string | null>(null);
  const [quizLoadError, setQuizLoadError] = useState<string | null>(null);
  const [stats, setStats] = useState<{ total: number | null; avgNep: number | null; avgQuality: number | null; languages: Set<string> }>({
    total: 0, avgNep: null, avgQuality: null, languages: new Set<string>(),
  });

  useEffect(() => {
    if (!profile) return;
    let active = true;
    (async () => {
      try {
        const [generationsResult, quizzesResult, generationCountResult] = await Promise.all([
          supabase.from('generations').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(10),
          supabase.from('quiz_forms').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(5),
          supabase.from('generations').select('*', { count: 'exact', head: true }).eq('user_id', profile.id),
        ]);
        if (!active) return;
        const gens = generationsResult.data ?? [];
        const qs = quizzesResult.data ?? [];
        const errors = [generationsResult.error, quizzesResult.error, generationCountResult.error].filter(Boolean).map((error) => error?.message);
        setLoadError(errors.length ? errors.join(' ') : null);
        setGenerationLoadError(generationsResult.error?.message ?? null);
        setQuizLoadError(quizzesResult.error?.message ?? null);
        setGenerations(gens as Generation[]);
        setQuizzes(qs as QuizForm[]);
        setStats({
          total: generationCountResult.error ? null : generationCountResult.count ?? 0,
          avgNep: averageScore(gens.map((g: Generation) => g.nep_confidence)),
          avgQuality: averageScore(gens.map((g: Generation) => g.quality_rating)),
          languages: new Set(gens.map((g: Generation) => g.target_language)),
        });
      } catch (error) {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Dashboard data could not be loaded.');
          setGenerationLoadError(error instanceof Error ? error.message : 'Dashboard data could not be loaded.');
          setQuizLoadError(error instanceof Error ? error.message : 'Dashboard data could not be loaded.');
          setStats({ total: null, avgNep: null, avgQuality: null, languages: new Set<string>() });
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => { active = false; };
  }, [profile]);

  return (
    <AppNav>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Welcome back, {profile?.full_name}</h1>
          <p className="mt-1 text-muted-foreground">Generate source-aware educational drafts and share them with your students.</p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-primary/20 animate-slide-up">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Generations</CardTitle>
              <FileText className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">{stats.total ?? '—'}</div></CardContent>
          </Card>
          <Card className="border-accent/20 animate-slide-up">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Recent NEP Alignment Estimate</CardTitle>
              <TrendingUp className="h-4 w-4 text-accent" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold text-accent">{stats.avgNep == null ? NOT_EVALUATED : formatNepScore(stats.avgNep, 1)}</div><p className="text-xs text-muted-foreground">Model-estimated (0–100), not an official certification</p></CardContent>
          </Card>
          <Card className="animate-slide-up">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Recent Content Quality Estimate</CardTitle>
              <Brain className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">{stats.avgQuality == null ? NOT_EVALUATED : formatQualityScore(stats.avgQuality, 1)}</div><p className="text-xs text-muted-foreground">Model-estimated (0–10)</p></CardContent>
          </Card>
          <Card className="animate-slide-up">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Languages Used</CardTitle>
              <Globe className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">{stats.languages.size}</div></CardContent>
          </Card>
        </div>

        {loadError && <Card className="border-destructive/40 bg-destructive/5"><CardContent role="alert" className="py-4 text-sm text-destructive">Some dashboard data could not be loaded: {loadError}</CardContent></Card>}

        {/* Quick Actions */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Link href="/professor/generate">
            <Card className="group cursor-pointer border-border/60 transition-all hover:border-primary/30 hover:shadow-lg">
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <FileText className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-semibold">Generate Content</h3>
                  <p className="text-sm text-muted-foreground">Create lesson plans, quizzes, and more</p>
                </div>
                <ArrowRight className="ml-auto h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
              </CardContent>
            </Card>
          </Link>
          <Link href="/professor/templates">
            <Card className="group cursor-pointer border-border/60 transition-all hover:border-primary/30 hover:shadow-lg">
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent transition-colors group-hover:bg-accent group-hover:text-accent-foreground">
                  <Brain className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-semibold">Manage Templates</h3>
                  <p className="text-sm text-muted-foreground">Browse available prompt templates</p>
                </div>
                <ArrowRight className="ml-auto h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
              </CardContent>
            </Card>
          </Link>
          <Link href="/professor/share">
            <Card className="group cursor-pointer border-border/60 transition-all hover:border-primary/30 hover:shadow-lg">
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <BarChart3 className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-semibold">Share Materials</h3>
                  <p className="text-sm text-muted-foreground">Distribute content to students</p>
                </div>
                <ArrowRight className="ml-auto h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
              </CardContent>
            </Card>
          </Link>
          <Link href="/professor/generate?template=lesson_plan">
            <Card className="group cursor-pointer border-border/60 transition-all hover:border-primary/30 hover:shadow-lg">
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <FileText className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-semibold">Lesson Plan Generator</h3>
                  <p className="text-sm text-muted-foreground">Build a session, module, or semester plan</p>
                </div>
                <ArrowRight className="ml-auto h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
              </CardContent>
            </Card>
          </Link>
          <Link href="/professor/generate?template=question_paper">
            <Card className="group cursor-pointer border-border/60 transition-all hover:border-primary/30 hover:shadow-lg">
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent transition-colors group-hover:bg-accent group-hover:text-accent-foreground">
                  <Brain className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-semibold">Question Paper Generator</h3>
                  <p className="text-sm text-muted-foreground">Validate a marks blueprint before generation</p>
                </div>
                <ArrowRight className="ml-auto h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* Recent Generations */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">Recent Generations</h2>
          {isLoading ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">Loading generations...</CardContent></Card>
          ) : generationLoadError ? (
            <Card><CardContent role="status" className="py-8 text-center text-muted-foreground">Recent generation history is unavailable.</CardContent></Card>
          ) : (generations || []).length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <FileText className="mb-3 h-10 w-10 text-muted-foreground/50" />
                <p className="text-muted-foreground">No generations yet. Start by creating content.</p>
                <Link href="/professor/generate" className="mt-4">
                  <Button size="sm" className="gap-2">Generate Content <ArrowRight className="h-4 w-4" /></Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {(generations || []).map((gen) => (
                <Card key={gen.id} className="border-border/60 transition-all hover:shadow-md">
                  <CardContent className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-medium">{TEMPLATE_TYPE_LABELS[gen.template_type] ?? gen.template_type}</p>
                        <p className="text-sm text-muted-foreground">{gen.target_language} · {new Date(gen.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5" title="Model-estimated NEP 2020 alignment">
                        <TrendingUp className="h-4 w-4 text-accent" />
                        <span className="text-sm font-medium">NEP est. {formatNepScore(gen.nep_confidence)}</span>
                      </div>
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium capitalize">{gen.status}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Recent Quizzes */}
        <div>
          <h2 className="mb-4 text-xl font-semibold">Recent Quizzes</h2>
          {isLoading ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">Loading quizzes...</CardContent></Card>
          ) : quizLoadError ? (
            <Card><CardContent role="status" className="py-8 text-center text-muted-foreground">Recent quizzes are unavailable.</CardContent></Card>
          ) : (quizzes || []).length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-8 text-center text-muted-foreground">No items created yet</CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {(quizzes || []).map((q) => (
                <Card key={q.id} className="border-border/60">
                  <CardContent className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10 text-accent">
                        <Brain className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-medium">{q.title}</p>
                        <p className="text-sm text-muted-foreground">{q.question_count} questions · {new Date(q.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                    {q.student_quiz_link && (
                      <a href={q.student_quiz_link} target="_blank" rel="noopener noreferrer">
                        <Button variant="outline" size="sm" className="gap-2">
                          <Globe className="h-4 w-4" /> Open Form
                        </Button>
                      </a>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppNav>
  );
}
