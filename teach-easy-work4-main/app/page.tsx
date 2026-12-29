'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { GraduationCap, FileText, ShieldCheck, Languages, BarChart3, Bell, ArrowRight, Brain, CheckCircle2 } from 'lucide-react';

type PublicMetrics = {
  professor_count: number;
  student_count: number;
  generation_count: number;
  recent_generation_count: number;
  question_bank_count: number;
  ready_source_count: number;
  grounded_generation_percent: number;
  average_nep_alignment_estimate: number | null;
};

export default function Home() {
  const { authError } = useAuth();
  const [metrics, setMetrics] = useState<PublicMetrics | null>(null);
  const [metricsUnavailable, setMetricsUnavailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/metrics', { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const data: unknown = await response.json();
        if (!response.ok || typeof data !== 'object' || data === null) throw new Error('Public metrics are unavailable.')
        const record = data as Record<string, unknown>
        const numericKeys = ['professor_count', 'student_count', 'generation_count', 'recent_generation_count', 'question_bank_count', 'ready_source_count', 'grounded_generation_percent']
        if (numericKeys.some((key) => typeof record[key] !== 'number') ||
          (record.average_nep_alignment_estimate !== null && typeof record.average_nep_alignment_estimate !== 'number')) {
          throw new Error('Public metrics returned an invalid shape.')
        }
        setMetrics(record as PublicMetrics)
      })
      .catch(() => {
        if (!controller.signal.aborted) setMetricsUnavailable(true)
      })
    return () => controller.abort()
  }, []);

  const features = [
    { icon: FileText, title: 'Lesson & Quiz Templates', desc: 'Ready-made layouts for lecture slides, study guides, visual notes with diagrams, and quizzes.' },
    { icon: ShieldCheck, title: 'Source Verification & Quality Checks', desc: 'Check cited materials, verify sources, and ensure lessons match syllabus standards.' },
    { icon: Languages, title: 'Multiple Languages', desc: 'Create teaching materials in English, Hindi, Bengali, Marathi, Telugu, and more.' },
    { icon: Brain, title: 'Send to Google Forms', desc: 'Publish structured quizzes directly to your Google Forms quickly with a link.' },
    { icon: BarChart3, title: 'Class Activity & Insights', desc: 'See teaching activity, material usage, and helpful progress reports.' },
    { icon: Bell, title: 'Student Hub', desc: 'Share course materials securely for students to review anytime.' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-background">
      {/* Nav */}
      <nav className="sticky top-0 z-50 border-b border-border/40 bg-card/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight">Teach Easy</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm" data-testid="nav-sign-in-button">Sign In</Button>
            </Link>
            <Link href="/signup">
              <Button size="sm" data-testid="nav-get-started-button">Get Started</Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden px-6 pb-16 pt-20">
        <div className="absolute inset-0 -z-10">
          <div className="absolute left-1/2 top-0 h-[400px] w-[600px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
          <div className="absolute right-0 top-40 h-[300px] w-[300px] rounded-full bg-accent/10 blur-3xl" />
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute left-[-18px] top-32 hidden rotate-[9deg] lg:block">
          <div className="h-32 w-40 rounded-lg border border-primary/10 bg-white/80 shadow-xl">
            <div className="mx-auto mt-5 h-2 w-24 rounded-full bg-primary/15" />
            <div className="mx-auto mt-3 h-2 w-28 rounded-full bg-primary/10" />
            <div className="mx-auto mt-3 h-2 w-20 rounded-full bg-primary/10" />
          </div>
          <div className="absolute right-[-12px] top-[-20px] h-36 w-16 rounded-lg border border-accent/20 bg-accent/70 shadow-lg" />
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute bottom-16 right-[-10px] hidden rotate-[-8deg] lg:block">
          <div className="h-36 w-44 rounded-xl border border-primary/10 bg-white/90 shadow-2xl">
            <div className="ml-5 mt-7 h-2 w-28 rounded-full bg-primary/15" />
            <div className="ml-5 mt-4 h-2 w-24 rounded-full bg-primary/10" />
          </div>
          <div className="absolute right-1 top-[-18px] h-28 w-14 rounded-lg border border-accent/20 bg-accent/80 shadow-lg" />
        </div>
        <div className="mx-auto max-w-4xl text-center">
          <h1 className="mb-6 text-5xl font-bold tracking-tight text-foreground sm:text-6xl animate-slide-up">
            Build for the hours
            <br />
            <span className="text-primary">between lectures.</span>
          </h1>
          <p className="mx-auto mb-10 max-w-2xl text-lg text-muted-foreground animate-slide-up">
            A platform for professors and students to create multilingual learning content,
            <br className="hidden sm:block" /> review source citations, and share course materials.
          </p>
          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row animate-slide-up">
            <>
                <Link href="/signup">
                  <Button size="lg" className="gap-2 px-8">
                    Start Creating <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/login">
                  <Button size="lg" variant="outline" className="px-8">Sign In</Button>
                </Link>
            </>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-sm text-muted-foreground">
            {['Source citations', 'AI rubric estimates', '5 Languages', 'Google Forms publishing'].map((item) => (
              <div key={item} className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-accent" />
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-border/60 bg-card/60 px-6 py-10" aria-label="Aggregated platform metrics">
        <div className="mx-auto max-w-7xl">
          <div className="mb-6 text-center">
            <h2 className="text-xl font-semibold">Teach Easy at a glance</h2>
            <p className="mt-1 text-sm text-muted-foreground">Aggregated platform counts only; no individual account or content is shown.</p>
          </div>
          {metrics ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Professor workspaces', metrics.professor_count.toLocaleString()],
                ['Student accounts', metrics.student_count.toLocaleString()],
                ['Generated boards', metrics.generation_count.toLocaleString()],
                ['Boards created in 30 days', metrics.recent_generation_count.toLocaleString()],
                ['Saved question-bank items', metrics.question_bank_count.toLocaleString()],
                ['Ready course sources', metrics.ready_source_count.toLocaleString()],
                ['Citation-linked sections', `${metrics.grounded_generation_percent.toFixed(1)}%`],
                ['NEP alignment estimate', metrics.average_nep_alignment_estimate == null ? 'Not evaluated' : `${metrics.average_nep_alignment_estimate.toFixed(1)} / 100`],
              ].map(([label, value]) => (
                <Card key={label} className="border-border/60">
                  <CardContent className="p-4 text-center">
                    <p className="text-2xl font-semibold tabular-nums">{value}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <p className="text-center text-sm text-muted-foreground" role="status">
              {metricsUnavailable ? 'Aggregated metrics are temporarily unavailable.' : 'Loading aggregate metrics…'}
            </p>
          )}
          {metrics && <p className="mt-3 text-center text-xs text-muted-foreground">Citation-linked sections use source citations with similarity ≥72%; this indicates retrieval alignment, not factual verification. NEP alignment is a model estimate.</p>}
        </div>
      </section>

      {authError && (
        <div className="mx-auto max-w-4xl px-6 pb-8">
          <div className="rounded-xl border border-primary/30 bg-secondary p-4 text-sm text-foreground" role="status">
            Authentication is unavailable: {authError}
          </div>
        </div>
      )}

      {/* Features */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 text-center">
            <h2 className="mb-4 text-3xl font-bold tracking-tight">Everything educators need, in one platform</h2>
            <p className="text-muted-foreground">Create, review, and share learning materials with clear limits on what automated scores mean.</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {(features || []).map((f, i) => (
              <Card key={i} className={`group border-border/60 text-center transition-all hover:border-primary/30 hover:shadow-lg animate-scale-in ${i === 1 || i === 4 ? 'border-primary/35 shadow-md ring-1 ring-primary/10' : ''}`}>
                <CardHeader>
                  <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/10 bg-white text-primary shadow-sm transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <f.icon className="h-7 w-7" />
                  </div>
                  <CardTitle className="text-xl">{f.title}</CardTitle>
                  <CardDescription className="text-base leading-relaxed">{f.desc}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 py-20" style={{ backgroundImage: 'radial-gradient(hsl(var(--primary) / 0.12) 1.5px, transparent 1.5px)', backgroundSize: '32px 32px' }}>
        <div className="mx-auto max-w-4xl">
          <Card className="overflow-hidden border-primary/10 bg-white/95 shadow-lg">
            <CardContent className="p-12 text-center">
              <h2 className="mb-4 text-3xl font-bold text-foreground">Ready to transform your teaching?</h2>
              <p className="mb-8 text-muted-foreground">Join Teach Easy to create and review multilingual educational content.</p>
              <Link href="/signup">
                <Button size="lg" className="gap-2">
                  Create Free Account <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>

      <footer className="bg-[#e6a638] px-6 py-5 text-[#1e2b26]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs sm:justify-center">
          <span>© 2026 Teach Easy. Built by Nitiratna</span>
          <Link href="/" className="hover:underline">Home</Link>
          <span>•</span>
          <span>Lesson Templates</span>
          <span>•</span>
          <span>Course Verification</span>
          <span>•</span>
          <span>Google Forms Quiz</span>
          <span>•</span>
          <Link href="/student" className="hover:underline">Student Hub</Link>
          <span>•</span>
          <Link href="/privacy" className="hover:underline">Privacy</Link>
          <span>•</span>
          <Link href="/terms" className="hover:underline">Terms</Link>
        </div>
      </footer>
    </div>
  );
}
