'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppNav } from '@/components/app-nav';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { TEMPLATE_TYPE_LABELS, type Generation } from '@/lib/types';
import { FileClock, FileText } from 'lucide-react';

export default function GenerationHistoryPage() {
  const { profile } = useAuth();
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [search, setSearch] = useState('');
  const [templateType, setTemplateType] = useState('all');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const { data, error: queryError } = await supabase.from('generations').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(200);
          if (!active) return;
          if (queryError) setError(queryError.message);
          else setGenerations((data ?? []) as Generation[]);
        } catch (queryError) {
          if (active) setError(queryError instanceof Error ? queryError.message : 'Saved generations could not be loaded.');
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

  const query = search.trim().toLowerCase();
  const filtered = generations.filter((generation) => {
    const label = TEMPLATE_TYPE_LABELS[generation.template_type] ?? generation.template_type;
    const matchesText = !query || `${label} ${generation.target_language} ${generation.input_variables.topic ?? ''} ${generation.input_variables.course_code ?? ''}`.toLowerCase().includes(query);
    return matchesText && (templateType === 'all' || generation.template_type === templateType);
  });
  const availableTypes = Array.from(new Set(generations.map((generation) => generation.template_type)));

  return (
    <AppNav>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Saved Generations</h1>
          <p className="mt-1 text-muted-foreground">Your generated boards remain in your account and can be reopened or exported.</p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><FileClock className="h-5 w-5 text-primary" /> Generation History</CardTitle>
            <CardDescription>{filtered.length} saved {filtered.length === 1 ? 'generation' : 'generations'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_240px]">
              <div className="space-y-2"><Label htmlFor="history-search">Search history</Label><Input id="history-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Topic, course code, language" /></div>
              <div className="space-y-2">
                <Label>Filter by board</Label>
                <Select value={templateType} onValueChange={setTemplateType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All boards</SelectItem>
                    {availableTypes.map((type) => <SelectItem key={type} value={type}>{TEMPLATE_TYPE_LABELS[type] ?? type}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">Could not load saved generations: {error}</p>}
            {!loading && !error && !filtered.length && (
              <div className="rounded-xl border border-dashed p-8 text-center">
                <FileText className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                <p className="font-medium">No saved generations found</p>
                <p className="mt-1 text-sm text-muted-foreground">Generated boards will appear here after you create them.</p>
                <Button asChild className="mt-4"><Link href="/professor/generate">Open Generator</Link></Button>
              </div>
            )}
            <div className="space-y-3">
              {filtered.map((generation) => {
                const label = TEMPLATE_TYPE_LABELS[generation.template_type] ?? generation.template_type;
                const topic = generation.input_variables.topic || generation.input_variables.course_title || 'Untitled board';
                return (
                  <div key={generation.id} className="flex flex-col gap-3 rounded-xl border border-border/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-medium">{topic}</p>
                        <Badge variant="outline">{label}</Badge>
                        <Badge variant={generation.grounding_status === 'sourced' ? 'default' : 'outline'}>{generation.grounding_status === 'sourced' ? 'Sourced' : generation.grounding_status === 'partial' ? 'Mixed' : 'External'}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{generation.target_language} · {new Date(generation.created_at).toLocaleString()}</p>
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/professor/generate?template=${encodeURIComponent(generation.template_type)}&generation=${encodeURIComponent(generation.id)}`}>Open board</Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppNav>
  );
}
