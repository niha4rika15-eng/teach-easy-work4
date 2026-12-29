import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function PrivacyPage() {
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-6 py-12">
      <Link href="/" className="text-sm text-primary hover:underline">Teach Easy</Link>
      <h1 className="mt-6 text-4xl font-semibold tracking-tight">Privacy</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: December 29, 2026</p>
      <div className="mt-8 space-y-5">
        <Card><CardHeader><CardTitle>Information this service stores</CardTitle></CardHeader><CardContent className="space-y-2 text-sm leading-6 text-muted-foreground">
          <p>Teach Easy stores the account information you provide, including your name, email address, institution, and selected account role. Professors may also store uploaded course documents, question-bank items, generation inputs, generated outputs, citations, and evaluation estimates.</p>
          <p>Students can access only course materials shared with them. Account data and private professor workspaces are protected by authenticated access policies.</p>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>How information is used</CardTitle></CardHeader><CardContent className="space-y-2 text-sm leading-6 text-muted-foreground">
          <p>Account information supports sign-in and role-based features. Course documents and generation inputs are used to retrieve relevant passages and create the output you request. Generated results and cited source references are saved to your account.</p>
          <p>When generation is requested, relevant inputs may be sent to the AI provider configured for this deployment. Do not upload confidential, sensitive, or personally identifying student information. External providers process requests under their own privacy and retention terms.</p>
          <p>Public platform metrics are aggregate counts and averages. The public metrics endpoint does not return account names, email addresses, source passages, question text, or generated content.</p>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Local drafts and account controls</CardTitle></CardHeader><CardContent className="space-y-2 text-sm leading-6 text-muted-foreground">
          <p>Unsaved generator form drafts stay in this browser on this device. Signing out attempts to clear drafts for that account. Generated boards are stored in the signed-in account workspace.</p>
          <p>Use the account email associated with your sign-in to request account access or deletion from the service operator. Do not include passwords or private course documents in support requests.</p>
        </CardContent></Card>
      </div>
    </main>
  );
}
