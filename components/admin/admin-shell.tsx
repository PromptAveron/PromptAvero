'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import {
  BookOpen,
  FileImage,
  FolderOpen,
  Image,
  MessageSquare,
  Route,
  Star,
  Text,
} from 'lucide-react'
import { signOutAction } from '@/app/admin/actions'
import { cn } from '@/lib/utils'

const tabs = [
  { label: 'Prompts', href: '/admin/prompts/', icon: Image },
  { label: 'Text prompts', href: '/admin/text-prompts/', icon: Text },
  { label: 'Media Library', href: '/admin/media/', icon: FileImage },
  { label: 'Blog', href: '/admin/blog/', icon: BookOpen },
  { label: 'Messages', href: '/admin/messages/', icon: MessageSquare },
  { label: 'Collections', href: '/admin/collections/', icon: FolderOpen },
  { label: 'Reviews', href: '/admin/reviews/', icon: Star },
  { label: 'Sitemap', href: '/sitemap.xml', icon: Route, external: true },
] as const

export function AdminShell({
  email,
  displayName,
  children,
}: {
  email: string
  displayName: string
  children: ReactNode
}) {
  const pathname = usePathname()
  return (
    <div data-admin-shell className="min-h-screen bg-[#eef2f7] text-slate-950">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2">
        Skip to main content
      </a>
      <header className="bg-[#0b1f3a] text-white">
        <div className="mx-auto flex min-h-16 max-w-[1600px] items-center justify-between px-4 sm:px-8">
          <Link href="/admin/prompts/" className="font-semibold tracking-tight">
            PromptAvero <span className="ml-2 text-xs font-normal text-slate-300">Admin</span>
          </Link>
          <div className="flex items-center gap-3 text-xs">
            <span className="hidden text-slate-200 sm:inline" title={email}>{displayName}</span>
            <form action={signOutAction}>
              <button className="rounded-md border border-slate-600 px-3 py-1.5 hover:bg-slate-700">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <nav aria-label="Admin modules" className="overflow-x-auto bg-[#102a4c] text-slate-200">
        <div className="mx-auto flex max-w-[1600px] items-stretch px-2 sm:px-6">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const external = 'external' in tab && tab.external
            const active = external ? false : pathname === tab.href || pathname.startsWith(tab.href.replace(/\/$/, ''))
            const content = (
              <>
                <Icon size={15} aria-hidden="true" />
                {tab.label}
              </>
            )
            return external ? (
              <a key={tab.label} href={tab.href} target="_blank" rel="noreferrer" className="flex min-h-12 items-center gap-2 whitespace-nowrap px-3 text-xs hover:bg-[#1d4976]">
                {content}
              </a>
            ) : (
              <Link key={tab.label} href={tab.href} aria-current={active ? 'page' : undefined} className={cn(
                'flex min-h-12 items-center gap-2 whitespace-nowrap px-3 text-xs',
                active ? 'border-b-2 border-sky-400 bg-[#1d4976] text-white' : 'hover:bg-[#183b61]',
              )}>
                {content}
              </Link>
            )
          })}
        </div>
      </nav>
      <main id="admin-main" className="mx-auto max-w-[1600px] px-4 py-6 sm:px-8 sm:py-8">
        {children}
      </main>
    </div>
  )
}
