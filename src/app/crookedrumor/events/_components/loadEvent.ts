import { cookies } from 'next/headers'
import { CR_ADMIN_COOKIE, verifyCrAdmin } from '@/lib/crooked/session'
import { getEventBySlug } from '@/lib/crooked/eventsDb'
import type { CrEvent } from '@/lib/crooked/events'

// Public pages see published events (public or private link). Drafts and
// archived events 404 for everyone except a logged in admin, who gets a
// preview banner instead.
export async function loadPublicEvent(slug: string): Promise<{ ev: CrEvent; preview: boolean } | null> {
  const ev = await getEventBySlug(slug).catch(() => null)
  if (!ev) return null
  if (ev.status !== 'draft' && !ev.archived) return { ev, preview: false }
  const admin = await verifyCrAdmin(cookies().get(CR_ADMIN_COOKIE)?.value)
  return admin ? { ev, preview: true } : null
}
