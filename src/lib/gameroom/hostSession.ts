// GameRoom host (DJ Maskoff) session. Reuses the RSVP HMAC token helpers
// (Web Crypto only, so middleware.ts can verify it on the Edge), signed with a
// derived secret and its own cookie, so no other ORCA admin token unlocks it.
import { signStaffSession, verifyStaffSession } from '@/lib/rsvp/session'

export const GR_HOST_COOKIE = 'gr-host-token'
export const GR_HOST_MAX_AGE = 60 * 60 * 24 * 14 // two weeks
const NAME = 'gameroom-host'

function secret(): string | null {
  const base = process.env.GAMEROOM_SESSION_SECRET || process.env.RSVP_STAFF_SESSION_SECRET
  return base ? `${base}:${NAME}` : null
}

export async function signHost(): Promise<string | null> {
  const s = secret()
  return s ? signStaffSession({ role: 'owner', displayName: NAME }, s, GR_HOST_MAX_AGE) : null
}

export async function verifyHost(token: string | undefined | null): Promise<boolean> {
  const s = secret()
  if (!s || !token) return false
  const payload = await verifyStaffSession(token, s)
  return !!payload && payload.displayName === NAME
}
