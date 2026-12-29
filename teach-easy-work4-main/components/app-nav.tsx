'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileClock,
  FileQuestion,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Presentation,
  Share2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import { clearUserDrafts } from '@/lib/draft-storage';

type NavItem = { href: string; label: string; icon: typeof LayoutDashboard }
type NavGroup = { label: string; items: NavItem[] }

const professorGroups: NavGroup[] = [
  { label: 'Workspace', items: [{ href: '/professor', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    label: 'Create',
    items: [
      { href: '/professor/generate', label: 'Generator Workspace', icon: FileText },
      { href: '/professor/generate?template=lesson_plan', label: 'Lesson Plan Board', icon: BookOpen },
      { href: '/professor/generate?template=question_paper', label: 'Question Paper Board', icon: FileQuestion },
      { href: '/professor/generate?template=ppt_outline', label: 'PPT Lecture Board', icon: Presentation },
      { href: '/professor/generate?template=word_brief', label: 'Structured Notes', icon: FileText },
      { href: '/professor/generate?template=visual_notes', label: 'Visual Notes', icon: BarChart3 },
      { href: '/professor/generate?template=quiz', label: 'Quiz & Forms', icon: FileQuestion },
    ],
  },
  {
    label: 'Manage',
    items: [
      { href: '/professor/share', label: 'Source Library', icon: Share2 },
      { href: '/professor/templates', label: 'Templates', icon: BookOpen },
      { href: '/professor/history', label: 'Saved Generations', icon: FileClock },
      { href: '/professor/question-bank', label: 'Question Bank', icon: FileQuestion },
    ],
  },
]

const studentGroups: NavGroup[] = [
  { label: 'Workspace', items: [{ href: '/student', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    label: 'Learning',
    items: [
      { href: '/student/materials', label: 'Shared Materials', icon: BookOpen },
      { href: '/student/notifications', label: 'Notifications', icon: Bell },
    ],
  },
]

function pageTitle(pathname: string): string {
  if (pathname === '/professor') return 'Dashboard'
  if (pathname === '/professor/generate') return 'Generator Workspace'
  if (pathname.startsWith('/professor/share')) return 'Source Library'
  if (pathname.startsWith('/professor/templates')) return 'Templates'
  if (pathname.startsWith('/professor/history')) return 'Saved Generations'
  if (pathname.startsWith('/professor/question-bank')) return 'Question Bank'
  if (pathname === '/student') return 'Dashboard'
  if (pathname.startsWith('/student/materials')) return 'Shared Materials'
  if (pathname.startsWith('/student/notifications')) return 'Notifications'
  return 'Teach Easy'
}

export function AppNav({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const groups = profile?.role === 'professor' ? professorGroups : profile?.role === 'student' ? studentGroups : []
  const sidebarWidth = collapsed ? 'lg:pl-[76px]' : 'lg:pl-64'

  async function handleSignOut() {
    if (profile) {
      try {
        await clearUserDrafts(profile.id)
      } catch (error) {
        toast.error(error instanceof Error ? `Some local drafts could not be cleared. ${error.message}` : 'Some local drafts could not be cleared.')
      }
    }
    await signOut()
    router.replace('/')
    router.refresh()
  }

  function isActive(href: string) {
    const path = href.split('?')[0]
    return pathname === path && (!href.includes('?') || href === '/professor/generate')
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {mobileOpen && <button aria-label="Close navigation" className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setMobileOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-border/70 bg-card transition-[width,transform] duration-200 ${collapsed ? 'w-64 lg:w-[76px]' : 'w-64'} ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="flex h-16 items-center justify-between border-b border-border/70 px-4">
          <Link href={profile?.role === 'student' ? '/student' : '/professor'} className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className={`truncate text-base font-semibold ${collapsed ? 'lg:hidden' : ''}`}>Teach Easy</span>
          </Link>
          <Button variant="ghost" size="icon" className="hidden shrink-0 lg:inline-flex" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed((value) => !value)}>
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X className="h-4 w-4" /></Button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {groups.map((group) => (
            <section key={group.label}>
              <h2 className={`mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground ${collapsed ? 'lg:hidden' : ''}`}>{group.label}</h2>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const active = isActive(item.href)
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      title={collapsed ? item.label : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={`group flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-150 ${collapsed ? 'lg:justify-center lg:px-0' : ''} ${active ? 'bg-primary/10 font-medium text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
                    >
                      <item.icon className="h-[18px] w-[18px] shrink-0" />
                      <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{item.label}</span>
                    </Link>
                  )
                })}
              </div>
            </section>
          ))}
        </nav>

        <div className={`border-t border-border/70 p-3 ${collapsed ? 'lg:px-2' : ''}`}>
          <div className={`mb-3 flex items-center gap-3 rounded-lg bg-muted/60 p-2 ${collapsed ? 'lg:justify-center' : ''}`}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
              {profile?.full_name?.trim().charAt(0).toUpperCase() || 'U'}
            </div>
            <div className={`min-w-0 flex-1 ${collapsed ? 'lg:hidden' : ''}`}>
              <p className="truncate text-sm font-medium">{profile?.full_name || 'Account'}</p>
              <p className="truncate text-xs capitalize text-muted-foreground">{profile?.role}</p>
            </div>
            <Button variant="ghost" size="icon" className={`h-8 w-8 shrink-0 ${collapsed ? 'lg:hidden' : ''}`} onClick={handleSignOut} title="Sign out" aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
          {collapsed && <Button variant="ghost" size="icon" className="hidden w-full lg:inline-flex" onClick={handleSignOut} title="Sign out" aria-label="Sign out"><LogOut className="h-4 w-4" /></Button>}
        </div>
      </aside>

      <div className={`min-h-screen transition-[padding] duration-200 ${sidebarWidth}`}>
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border/70 bg-background/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu className="h-5 w-5" /></Button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{pageTitle(pathname)}</p>
              <p className="hidden text-xs text-muted-foreground sm:block">{profile?.role === 'professor' ? 'Teaching workspace' : 'Learning workspace'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden rounded-full border border-border px-3 py-1 text-xs text-muted-foreground sm:inline-flex" title="Form drafts stay on this device; generated content is saved to your account.">Private workspace</span>
            {profile?.role === 'professor' && (
              <Button asChild size="sm" className="gap-2">
                <Link href="/professor/share"><Share2 className="h-4 w-4" /><span className="hidden sm:inline">Upload Material</span></Link>
              </Button>
            )}
            {profile?.role === 'student' && (
              <Button asChild variant="ghost" size="icon" aria-label="Notifications"><Link href="/student/notifications"><Bell className="h-4 w-4" /></Link></Button>
            )}
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={handleSignOut} title="Sign out" aria-label="Sign out"><LogOut className="h-4 w-4" /></Button>
          </div>
        </header>
        <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  )
}
