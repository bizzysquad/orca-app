'use client'

import type { Registration } from '@/lib/crooked/events'

export type SetRegs = React.Dispatch<React.SetStateAction<Registration[]>>

// PATCH registrations and merge the result into local state. Returns the
// list of per row failures (empty = all good).
export async function patchRegs(eventId: string, body: Record<string, unknown>, setRegs: SetRegs): Promise<string[]> {
  const res = await fetch(`/api/crookedrumors/admin/events/${eventId}/registrations`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) { window.location.href = '/crookedrumor/admin/login'; return ['Logged out'] }
  if (!res.ok) return [data.error || 'Update failed']
  const updated: Registration[] = data.registrations || []
  const deleted = new Set<string>(data.deleted || [])
  setRegs(list => list.filter(r => !deleted.has(r.id)).map(r => updated.find(u => u.id === r.id) || r))
  return data.failed || []
}
