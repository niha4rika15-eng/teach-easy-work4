import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function TermsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-6 py-12">
      <Link href="/" className="text-sm text-primary hover:underline">Teach Easy</Link>
      <h1 className="mt-6 text-4xl font-semibold tracking-tight">Terms of Use</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: December 29, 2026</p>
      <div className="mt-8 space-y-5">
        <Card><CardHeader><CardTitle>Educational assistance</CardTitle></CardHeader><CardContent className="space-y-2 text-sm leading-6 text-muted-foreground">
          <p>Teach Easy provides tools for drafting lesson plans, assessments, presentations, notes, and shared learning materials. Outputs are AI-generated drafts that require review by a qualified educator before classroom, examination, or institutional use.</p>
          <p>Citations indicate retrieved source passages and similarity is a retrieval signal. Neither citations nor model-generated quality, evidence-risk, or NEP-alignment estimates independently verify factual accuracy or institutional compliance.</p>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Your responsibilities</CardTitle></CardHeader><CardContent className="space-y-2 text-sm leading-6 text-muted-foreground">
          <p>You are responsible for the accuracy and suitability of materials you create, upload, publish, and share. Upload only documents you are authorized to use, and do not submit private student records or information you are not permitted to disclose.</p>
          <p>Keep account credentials private. Do not use shared-material features to distribute content to users who are not authorized to receive it.</p>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Availability and external services</CardTitle></CardHeader><CardContent className="space-y-2 text-sm leading-6 text-muted-foreground">
          <p>AI, storage, email, and publishing integrations depend on external providers and may be unavailable or change. Generated content and scores are provided without a guarantee of completeness, accuracy, availability, or fitness for a particular purpose.</p>
          <p>By using the service, you agree to follow applicable laws, institutional policies, and the terms of any connected third-party services.</p>
        </CardContent></Card>
      </div>
    </main>
  );
}
