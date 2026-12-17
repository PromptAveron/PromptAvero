import { ConfirmSubmit } from '@/components/admin/confirm-submit'
import { deleteReviewAction, updateReviewAction } from '@/app/admin/actions'
import { requireAdmin } from '@/lib/supabase/admin'
import { formatDate } from '@/lib/format'

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const [filters, { supabase }] = await Promise.all([searchParams, requireAdmin()])
  const { data: reviews, error } = await supabase
    .from('reviews')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw new Error(`Could not load reviews: ${error.message}`)
  const rows = reviews ?? []
  const pending = rows.filter((review) => review.status === 'pending').length
  const approved = rows.filter((review) => review.status === 'approved')
  const rejected = rows.filter((review) => review.status === 'rejected').length
  const average = approved.length
    ? (approved.reduce((sum, review) => sum + review.rating, 0) / approved.length).toFixed(1)
    : '0.0'

  return (
    <div>
      {filters.deleted ? (
        <p role="status" className="mb-4 rounded-md bg-green-50 px-3 py-2 text-xs text-green-800">
          Review deleted.
        </p>
      ) : null}
      <h1 className="text-3xl font-semibold">Review moderation</h1>
      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Pending</p><p className="mt-2 text-2xl font-semibold">{pending}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Approved</p><p className="mt-2 text-2xl font-semibold">{approved.length}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Rejected</p><p className="mt-2 text-2xl font-semibold">{rejected}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Average</p><p className="mt-2 text-2xl font-semibold">{average} / 5</p></div>
      </div>
      <div className="mt-6 space-y-3">
        {rows.map((review) => (
          <article key={review.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">{review.display_name}</h2>
                <p className="mt-1 text-xs text-slate-500">{formatDate(review.created_at)}</p>
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{review.status}</span>
            </div>
            <p className="mt-3 text-sm" aria-label={`${review.rating} out of 5 stars`}>
              {Array.from({ length: 5 }, (_, index) => index < review.rating ? '★' : '☆').join('')}
            </p>
            {review.comment ? <p className="mt-3 text-sm leading-6">{review.comment}</p> : null}
            {review.user_agent ? (
              <details className="mt-3 text-xs text-slate-500">
                <summary>Browser details</summary>
                <p className="mt-2 break-words">{review.user_agent}</p>
              </details>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              {review.status !== 'approved' ? (
                <form action={updateReviewAction}>
                  <input type="hidden" name="id" value={review.id} />
                  <input type="hidden" name="status" value="approved" />
                  <input type="hidden" name="display_name" value={review.display_name} />
                  <button className="rounded-md bg-green-600 px-3 py-2 text-xs font-semibold text-white">Approve</button>
                </form>
              ) : null}
              {review.status !== 'rejected' ? (
                <form action={updateReviewAction}>
                  <input type="hidden" name="id" value={review.id} />
                  <input type="hidden" name="status" value="rejected" />
                  <input type="hidden" name="display_name" value={review.display_name} />
                  <button className="rounded-md bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-800">Reject</button>
                </form>
              ) : null}
              <ConfirmSubmit
                action={deleteReviewAction}
                fields={{ id: review.id }}
                confirmation="Delete this review permanently?"
                label="Delete"
                className="rounded-md border border-red-200 px-3 py-2 text-xs font-semibold text-red-700"
              />
            </div>
          </article>
        ))}
        {!rows.length ? (
          <p className="rounded-xl border border-slate-200 bg-white px-4 py-14 text-center text-sm text-slate-500">
            No reviews submitted.
          </p>
        ) : null}
      </div>
    </div>
  )
}
