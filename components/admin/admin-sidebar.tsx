'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import {
  AlignJustify,
  ArrowUpRight,
  BookOpen,
  ChartNoAxesColumn,
  ChevronLeft,
  ChevronRight,
  FileImage,
  FileText,
  Folder,
  FolderOpen,
  MessageSquare,
  Route,
  Search,
  Settings2,
  Star,
  Text,
  X,
} from 'lucide-react'
import { signOutAction } from '@/app/admin/actions'
import { cn } from '@/lib/utils'

const links = [
  { label: 'Dashboard', href: '/admin/', icon: ChartNoAxesColumn },
  { label: 'Prompts', href: '/admin/prompts/', icon: FileText },
  { label: 'Text Prompts', href: '/admin/text-prompts/', icon: Text },
  { label: 'Categories', href: '/admin/categories/', icon: Folder },
  { label: 'Media Library', href: '/admin/media/', icon: FileImage },
  { label: 'Blog', href: '/admin/blog/', icon: BookOpen },
  { label: 'Collections', href: '/admin/collections/', icon: FolderOpen },
  { label: 'Messages', href: '/admin/messages/', icon: MessageSquare },
  { label: 'Reviews', href: '/admin/reviews/', icon: Star },
  { label: 'SEO', href: '/admin/seo/', icon: Search },
  { label: 'Site Settings', href: '/admin/settings/', icon: Settings2 },
  { label: 'Sitemap', href: '/sitemap.xml', icon: Route, external: true },
]

export function AdminSidebar({ email }: { email: string }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const navigation = (
    <>
      <div className={cn(
        'flex items-start border-b border-border py-6',
        collapsed ? 'justify-between px-5 md:justify-center md:px-2' : 'justify-between px-5',
      )}>
        <div className={collapsed ? 'md:sr-only' : ''}>
          <Link href="/admin/" className="text-[17px] font-semibold tracking-[-0.04em]">PromptAvero</Link>
          <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Content studio</p>
        </div>
        <button className="rounded-md p-1 md:hidden" onClick={() => setOpen(false)} aria-label="Close navigation">
          <X size={18} />
        </button>
        <button
          type="button"
          className="hidden size-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-muted hover:text-foreground md:flex"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>
      <Link
        href="/"
        target="_blank"
        rel="noreferrer"
        title="View site"
        className={cn(
          'mx-3 mt-4 flex items-center rounded-md py-2 text-xs text-muted-foreground hover:bg-muted',
          collapsed ? 'justify-between px-3 md:justify-center md:px-2' : 'justify-between px-3',
        )}
      >
        <span className={cn(collapsed ? 'md:hidden' : '')}>View site</span>
        <ArrowUpRight size={14} className={collapsed ? 'md:size-4' : ''} />
      </Link>
      <nav aria-label="Admin navigation" className={cn('mt-6 flex-1 overflow-y-auto', collapsed ? 'px-2' : 'px-3')}>
        <p className={cn(
          'pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground',
          collapsed ? 'px-3 md:hidden' : 'px-3',
        )}>Workspace</p>
        <ul className="space-y-1">
          {links.map((link) => {
            const { label, href, icon: Icon } = link
            if ('external' in link && link.external) {
              return (
                <li key={href}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    title={collapsed ? label : undefined}
                    className={cn(
                      'flex items-center rounded-md py-2.5 text-[13px] text-muted-foreground hover:bg-muted hover:text-foreground',
                      collapsed ? 'gap-3 px-3 md:justify-center md:px-2' : 'gap-3 px-3',
                    )}
                  >
                    <Icon size={16} strokeWidth={1.7} />
                    <span className={collapsed ? 'md:hidden' : ''}>{label}</span>
                  </a>
                </li>
              )
            }
            const active = href === '/admin/' ? pathname === '/admin/' : pathname.startsWith(href.slice(0, -1))
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  title={collapsed ? label : undefined}
                  className={cn(
                    'flex items-center rounded-md py-2.5 text-[13px] transition-colors',
                    collapsed ? 'gap-3 px-3 md:justify-center md:px-2' : 'gap-3 px-3',
                    active ? 'bg-brand-soft font-medium text-brand-text' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  <Icon size={16} strokeWidth={1.7} />
                  <span className={collapsed ? 'md:hidden' : ''}>{label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
      <div className={cn('border-t border-border', collapsed ? 'p-2' : 'p-4')}>
        <div className={cn('truncate text-xs font-medium', collapsed ? 'md:hidden' : '')} title={email}>{email}</div>
        <form action={signOutAction}>
          <button
            type="submit"
            title="Sign out"
            className={cn(
              'mt-2 w-full rounded-md py-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground',
              collapsed ? 'px-2 text-left md:flex md:justify-center' : 'px-2 text-left',
            )}
          >
            <span className={collapsed ? 'md:hidden' : ''}>Sign out</span>
            {collapsed ? <X size={16} className="hidden md:block" /> : null}
          </button>
        </form>
      </div>
    </>
  )
  return (
    <>
      <button
        className="fixed left-3 top-3 z-30 flex size-10 items-center justify-center rounded-md border border-border bg-card md:hidden"
        onClick={() => setOpen(true)}
        aria-label="Open admin navigation"
      >
        <AlignJustify size={18} />
      </button>
      {open ? <button aria-label="Close navigation" className="fixed inset-0 z-30 bg-black/25 md:hidden" onClick={() => setOpen(false)} /> : null}
      <aside className={cn(
        'fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-border bg-card transition-all md:sticky md:top-0 md:h-screen md:flex-none md:shrink-0 md:self-start md:translate-x-0 md:transform-none',
        collapsed ? 'md:w-[72px]' : 'md:w-[248px]',
        open ? 'translate-x-0' : '-translate-x-full',
      )}>
        {navigation}
      </aside>
    </>
  )
}
