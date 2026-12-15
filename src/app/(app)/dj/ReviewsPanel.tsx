'use client'

// Moderation for the shared review table (DJ website + GameRoom).
// New reviews wait here as Pending; only Approved ones show publicly, and
// only when the guest allowed it. Hide is for spam, abuse or personal
// details, not for honest negative reviews.

import { useCallback, useEffect, useState } from 'react'
import { useTheme } from '@/context/ThemeContext'
import { Panel, PanelTitle, Button, Choice } from '@/components/ui/kit'

type Status = 'pending' | 'approved' | 'rejected' | 'spam'
type View = 'pending' | 'approved' | 'hidden' | 'all'

interface AdminReview {
  id: string
  name: string | null
  rating: number
  review: string
  event_name: string | null
  rating_music: number | null
  rating_entertainment: number | null
  rating_games: number | null
  public_ok: boolean
  status: Status
  source: 'website' | 'gameroom' | 'legacy'
  created_at: string
  flags: string[]
}

const SOURCE_LABEL = { website: 'DJ website', gameroom: 'GameRoom', legacy: 'DJ website' }
const FLAG_LABEL: Record<string, string> = { link: 'Has a link', email: 'Has an email', phone: 'Has a phone number', language: 'Strong language' }

export default function ReviewsPanel() {
  const { theme } = useTheme()
  const [reviews, setReviews] = useState<AdminReview[]>([])
  const [view, setView] = useState<View>('pending')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/reviews/admin', { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not load reviews')
      setReviews(data.reviews || [])
      setError('')
    } catch (err: any) {
      setError(err.message)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const setStatus = async (id: string, status: Status) => {
    setBusy(id)
    try {
      const res = await fetch('/api/reviews/admin', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status }) })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Could not update the review')
      setReviews(prev => prev.map(r => (r.id === id ? { ...r, status } : r)))
    } catch (err: any) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  const remove = async (id: string) => {
    if (!window.confirm('Delete this review for good?')) return
    setBusy(id)
    try {
      const res = await fetch(`/api/reviews/admin?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Could not delete the review')
      setReviews(prev => prev.filter(r => r.id !== id))
    } catch (err: any) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  const pending = reviews.filter(r => r.status === 'pending').length
  const shown = reviews.filter(r =>
    view === 'all' ? true : view === 'hidden' ? r.status === 'rejected' || r.status === 'spam' : r.status === view)

  return (
    <Panel>
      <PanelTitle
        title="Customer reviews"
        sub="From your website and GameRoom. Approved reviews show on both, if the guest allowed it."
        right={<span className="text-[13px] tnum" style={{ color: pending ? theme.accent : theme.subtext }}>{pending} pending</span>}
      />
      <div className="mb-3">
        <Choice<View> value={view} onChange={setView} options={[
          { value: 'pending', label: `Pending${pending ? ` (${pending})` : ''}` },
          { value: 'approved', label: 'Approved' },
          { value: 'hidden', label: 'Hidden' },
          { value: 'all', label: 'All' },
        ]} />
      </div>
      {error && <p className="text-[13px] mb-2" style={{ color: theme.bad }}>{error}</p>}
      {shown.length === 0 ? (
        <p className="text-[13px]" style={{ color: theme.subtext }}>{view === 'pending' ? 'Nothing waiting for review.' : 'No reviews here.'}</p>
      ) : (
        <ul>
          {shown.map((r, i) => (
            <li key={r.id} className="py-3" style={{ borderTop: i ? `1px solid ${theme.border}` : undefined }}>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-[13px] font-medium" style={{ color: theme.text }}>{r.name || 'Guest'}</span>
                <span className="text-[13px] tnum" style={{ color: theme.accent }} aria-label={`${r.rating} stars`}>{'★'.repeat(r.rating)}<span style={{ color: theme.border }}>{'★'.repeat(5 - r.rating)}</span></span>
                <span className="text-[11px]" style={{ color: theme.subtext }}>
                  {SOURCE_LABEL[r.source]}{r.event_name ? ` · ${r.event_name}` : ''} · {new Date(r.created_at).toLocaleDateString()}
                </span>
              </div>
              <p className="text-[13px] mt-1 whitespace-pre-line" style={{ color: theme.subtext }}>{r.review}</p>
              {(r.rating_music || r.rating_entertainment || r.rating_games) && (
                <p className="text-[11px] mt-1" style={{ color: theme.subtext }}>
                  {[['Music', r.rating_music], ['Entertainment', r.rating_entertainment], ['Games', r.rating_games]].filter(([, v]) => v).map(([k, v]) => `${k} ${v}/5`).join(' · ')}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {!r.public_ok && <Tag text="Private, never shown" color={theme.subtext} />}
                {r.status === 'spam' && <Tag text="Marked spam" color={theme.bad} />}
                {r.status === 'rejected' && <Tag text="Hidden" color={theme.subtext} />}
                {r.flags.map(f => <Tag key={f} text={FLAG_LABEL[f] || f} color={theme.bad} />)}
                <span className="flex-1" />
                {r.status !== 'approved' && <Button size="sm" variant="primary" disabled={busy === r.id} onClick={() => setStatus(r.id, 'approved')}>Approve</Button>}
                {r.status !== 'rejected' && <Button size="sm" disabled={busy === r.id} onClick={() => setStatus(r.id, 'rejected')}>Hide</Button>}
                {r.status !== 'spam' && <Button size="sm" variant="ghost" disabled={busy === r.id} onClick={() => setStatus(r.id, 'spam')}>Spam</Button>}
                <Button size="sm" variant="danger" disabled={busy === r.id} onClick={() => remove(r.id)}>Delete</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function Tag({ text, color }: { text: string; color: string }) {
  return <span className="text-[11px] px-2 py-0.5 rounded-md" style={{ color, border: `1px solid ${color}55` }}>{text}</span>
}
