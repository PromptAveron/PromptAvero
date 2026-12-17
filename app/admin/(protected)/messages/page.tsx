import { saveMessageAction } from '@/app/admin/actions'
import { requireAdmin } from '@/lib/supabase/admin'
import { formatDate } from '@/lib/format'

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const [filters, { supabase }] = await Promise.all([searchParams, requireAdmin()])
  const { data: messages, error } = await supabase.from('messages').select('*').order('created_at', { ascending: false }).limit(30)
  if (error) throw new Error(`Could not load messages: ${error.message}`)
  return (
    <div className="mx-auto max-w-4xl">
      {filters.saved ? <p role="status" className="mb-4 rounded-md bg-green-50 px-3 py-2 text-xs text-green-800">Message posted.</p> : null}
      <h1 className="text-3xl font-semibold">Team messages</h1>
      <form action={saveMessageAction} className="mt-6 flex gap-2 rounded-xl border border-slate-200 bg-white p-3"><label className="sr-only" htmlFor="message-body">Message</label><input id="message-body" name="body" required placeholder="Write a message or /digest" className="h-11 min-w-0 flex-1 rounded-md border border-slate-300 px-3 text-sm" /><button className="rounded-md bg-blue-600 px-4 text-xs font-semibold text-white">Send</button></form>
      <div className="mt-5 space-y-3">
        {(messages ?? []).map((message) => (
          <article key={message.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <div><span className="text-sm font-semibold">{message.author_name}</span><span className="ml-2 text-xs text-slate-500">{message.role}</span></div>
              <time className="text-xs text-slate-500">{formatDate(message.created_at)}</time>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm">{message.body}</p>
          </article>
        ))}
        {!messages?.length ? <p className="rounded-xl border border-slate-200 bg-white px-4 py-12 text-center text-sm text-slate-500">No team messages yet.</p> : null}
      </div>
    </div>
  )
}
