'use client'

// Keeps one phone in sync with an online room. The server pings the room's
// Realtime channel (just a version number) after every change and this hook
// refetches; it also polls as a backup, faster when Realtime is not connected,
// and asks right when a timer is due. The seat token lives in localStorage.

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient, type RealtimeChannel } from '@supabase/supabase-js'
import type { PublicRoom } from '@/lib/gameroom/rooms/core'

const TOKENS = 'gr-seats'

function readTokens(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(TOKENS) || '{}') || {} } catch { return {} }
}

export function tokenFor(code: string): string | null {
  return typeof window === 'undefined' ? null : readTokens()[code] ?? null
}

export function saveToken(code: string, token: string) {
  try {
    const all = readTokens()
    all[code] = token
    // Keep the last 20 tables only.
    const keys = Object.keys(all)
    for (const k of keys.slice(0, Math.max(0, keys.length - 20))) delete all[k]
    localStorage.setItem(TOKENS, JSON.stringify(all))
  } catch { /* private mode: the seat lasts for this page only */ }
}

let rt: ReturnType<typeof createClient> | null = null
function realtime() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return null
  // Separate from ORCA's login client: no session, nothing stored.
  rt ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'gr-rt' } })
  return rt
}

export async function openTable(game: string, name: string, settings: unknown, open: boolean): Promise<{ code?: string; error?: string }> {
  try {
    const res = await fetch('/api/gameroom/rooms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game, name, settings, open }) })
    const j = await res.json()
    if (!res.ok) return { error: j.error || 'Could not open a table' }
    saveToken(j.code, j.token)
    return { code: j.code }
  } catch {
    return { error: 'No connection. Try again.' }
  }
}

export function useRoom(code: string) {
  const [room, setRoom] = useState<PublicRoom | null>(null)
  const [error, setError] = useState('')
  const [missing, setMissing] = useState(false)
  const [live, setLive] = useState(false)
  const version = useRef(0)
  /** Server clock minus phone clock. */
  const skew = useRef(0)
  const busy = useRef(false)
  const again = useRef(false)

  const apply = useCallback((r: PublicRoom) => {
    if (r.version < version.current) return
    version.current = r.version
    skew.current = r.now - Date.now()
    setRoom(r)
  }, [])

  const load = useCallback(async (force = false) => {
    if (busy.current) { again.current = true; return }
    busy.current = true
    try {
      const token = tokenFor(code)
      const v = force ? '' : `?v=${version.current}`
      const res = await fetch(`/api/gameroom/rooms/${code}${v}`, { cache: 'no-store', headers: token ? { 'x-gr-token': token } : {} })
      const j = await res.json()
      if (res.status === 404) { setMissing(true); return }
      if (!res.ok) throw new Error(j.error)
      // The phone got a seat while this was in flight: this answer is for a
      // stranger. Drop it and ask again as the seated player.
      if (tokenFor(code) !== token) { again.current = true; return }
      if (j.room) apply(j.room)
      else if (typeof j.now === 'number') skew.current = j.now - Date.now()
      setError('')
    } catch {
      setError('Connection is shaky. Retrying...')
    } finally {
      busy.current = false
      if (again.current) { again.current = false; void load() }
    }
  }, [code, apply])

  /** Run a room operation. Returns an error message, or '' when it worked. */
  const send = useCallback(async (op: string, extra: Record<string, unknown> = {}): Promise<string> => {
    try {
      const token = tokenFor(code)
      const res = await fetch(`/api/gameroom/rooms/${code}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { 'x-gr-token': token } : {}) },
        body: JSON.stringify({ op, ...extra }),
      })
      const j = await res.json()
      if (j.token) saveToken(code, j.token)
      if (j.room) apply(j.room)
      if (res.status === 404) setMissing(true)
      return res.ok ? '' : j.error || 'That did not work'
    } catch {
      return 'No connection. Try again.'
    }
  }, [code, apply])

  // First load, Realtime pings, and the backup poll.
  useEffect(() => {
    void load(true)
    const client = realtime()
    let channel: RealtimeChannel | null = null
    if (client) {
      channel = client.channel(`gr-room-${code}`)
        .on('broadcast', { event: 'v' }, msg => { if (Number(msg.payload?.v) > version.current) void load() })
        .subscribe(status => setLive(status === 'SUBSCRIBED'))
    }
    const onVisible = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      if (channel && client) void client.removeChannel(channel)
    }
  }, [code, load])

  useEffect(() => {
    const ms = live ? 6000 : 1500
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load() }, ms)
    return () => clearInterval(t)
  }, [live, load])

  // Ask the moment a timer runs out (question ends, reveal ends).
  const due = room?.dueAt ?? null
  useEffect(() => {
    if (!due) return
    const wait = due - (Date.now() + skew.current) + 120
    const t = setTimeout(() => void load(), Math.max(50, wait))
    return () => clearTimeout(t)
  }, [due, room?.version, load])

  /** The server's idea of now. */
  const now = useCallback(() => Date.now() + skew.current, [])

  return { room, error, missing, live, send, reload: load, now }
}
