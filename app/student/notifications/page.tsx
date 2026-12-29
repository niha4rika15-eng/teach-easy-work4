'use client';

import { useEffect, useState } from 'react';
import { AppNav } from '@/components/app-nav';
import { useAuth } from '@/lib/auth-context';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/lib/supabase/client';
import { Notification } from '@/lib/types';
import { Bell, Clock, Calendar, Trash2, Plus } from 'lucide-react';
import { toast } from 'sonner';

export default function NotificationsPage() {
  const { profile } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [title, setTitle] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    (async () => {
      try {
        const { data, error } = await supabase.from('notifications')
          .select('*')
          .eq('user_id', profile.id)
          .order('scheduled_for', { ascending: true });
        if (!active) return;
        setLoadError(error?.message ?? null);
        setNotifications((data ?? []) as Notification[]);
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : 'Reminders could not be loaded.');
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => { active = false; };
  }, [profile]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    const alarmTime = new Date(scheduledFor);
    if (!title.trim() || !scheduledFor || Number.isNaN(alarmTime.getTime()) || alarmTime <= new Date()) {
      toast.error('Enter a title and a future reminder time.');
      return;
    }
    const { data, error } = await supabase.from('notifications').insert({
      user_id: profile.id,
      title: title.trim(),
      scheduled_for: alarmTime.toISOString(),
      notification_type: 'reminder',
      is_sent: false,
    }).select().single();

    if (error) {
      setLoadError(error.message);
      toast.error(`Failed to save reminder: ${error.message}`);
    } else {
      setNotifications((current) => [...current, data as Notification].sort((a, b) => a.scheduled_for.localeCompare(b.scheduled_for)));
      setLoadError(null);
      setTitle(''); setScheduledFor('');
      toast.success('In-app reminder saved. The app does not send push or email notifications.');
    }
  }

  async function handleDelete(id: string) {
    const { error } = await supabase.from('notifications').delete().eq('id', id).eq('user_id', profile?.id);
    if (error) {
      toast.error(`Failed to delete reminder: ${error.message}`);
    } else {
      setNotifications((current) => current.filter((notification) => notification.id !== id));
      toast.success('Notification removed');
    }
  }

  return (
    <AppNav>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Study Reminders</h1>
          <p className="mt-1 text-muted-foreground">Save an in-app reminder. Push and email delivery are not configured.</p>
        </div>
        {loadError && <Card className="border-destructive/40 bg-destructive/5"><CardContent className="py-4 text-sm text-destructive">Reminders could not be loaded or saved: {loadError}</CardContent></Card>}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Plus className="h-5 w-5 text-primary" /> Schedule Reminder</CardTitle>
              <CardDescription>Save a reminder to your student dashboard</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Title</Label>
                  <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Chapter 5 Review" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="scheduledFor">Schedule For</Label>
                  <Input id="scheduledFor" type="datetime-local" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} required />
                </div>
                <Button type="submit" className="w-full gap-2"><Bell className="h-4 w-4" /> Save Reminder</Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Scheduled ({notifications.length})</h2>
            {isLoading ? <Card><CardContent className="py-8 text-center text-muted-foreground">Loading reminders...</CardContent></Card> : loadError && notifications.length === 0 ? null : notifications.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                  <Bell className="mb-3 h-10 w-10 text-muted-foreground/50" />
                  <p className="text-muted-foreground">No notifications scheduled</p>
                </CardContent>
              </Card>
            ) : (
              (notifications || []).map((n) => (
                <Card key={n.id} className="border-border/60">
                  <CardContent className="flex items-start justify-between p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10 text-accent">
                        <Clock className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-medium">{n.title}</p>
                        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="h-3 w-3" /> {new Date(n.scheduled_for).toLocaleString()}
                        </p>
                        <span className="mt-1 inline-block rounded-full bg-muted px-2 py-0.5 text-xs font-medium capitalize">In-app reminder</span>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(n.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      </div>
    </AppNav>
  );
}
