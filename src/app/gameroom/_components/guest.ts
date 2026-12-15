'use client'

// Guest state that lives only on this phone: nickname and the sound switch.
// No account, no server copy. Clearing the browser forgets it.

import { useCallback, useMemo, useSyncExternalStore } from 'react'

const NICK_KEY = 'gr-nick'
const SOUND_KEY = 'gr-sound'
const EVENT = 'gr-guest-change'

function read(key: string): string {
  try { return localStorage.getItem(key) || '' } catch { return '' }
}

function write(key: string, value: string) {
  try {
    if (value) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  } catch {}
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

/** The guest's nickname ('' until they pick one). */
export function useNickname(): [string, (nick: string) => void] {
  const nick = useSyncExternalStore(subscribe, () => read(NICK_KEY), () => '')
  const set = useCallback((n: string) => write(NICK_KEY, n), [])
  return [nick, set]
}

/** Sound is off until the guest turns it on. */
export function useSound(): { on: boolean; toggle: () => void; play: (kind: Sfx) => void } {
  const on = useSyncExternalStore(subscribe, () => read(SOUND_KEY) === 'on', () => false)
  const toggle = useCallback(() => {
    const next = read(SOUND_KEY) === 'on' ? '' : 'on'
    write(SOUND_KEY, next)
    if (next) blip('tap')
  }, [])
  const play = useCallback((kind: Sfx) => { if (read(SOUND_KEY) === 'on') blip(kind) }, [])
  return { on, toggle, play }
}

// ─── tiny synth: no audio files to download ───────────────────────────────

export type Sfx = 'tap' | 'drop' | 'win' | 'lose' | 'draw' | 'right' | 'wrong'

let ctx: AudioContext | null = null

const NOTES: Record<Sfx, [number, number][]> = {
  tap: [[660, 0.05]],
  drop: [[220, 0.07], [180, 0.06]],
  win: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.22]],
  lose: [[392, 0.14], [330, 0.14], [262, 0.26]],
  draw: [[440, 0.12], [440, 0.16]],
  right: [[784, 0.08], [1047, 0.14]],
  wrong: [[233, 0.2]],
}

function blip(kind: Sfx) {
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext
    if (!AC) return
    ctx = ctx || new AC()
    let t = ctx.currentTime
    for (const [freq, len] of NOTES[kind]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + len + 0.02)
      t += len
    }
  } catch {}
}

// ─── event the guest joined by QR code ────────────────────────────────────

const EVENT_KEY = 'gr-event'
/** A joined event is forgotten after this long, so tomorrow's casual play is casual. */
const EVENT_TTL_MS = 18 * 60 * 60 * 1000

export interface GuestEvent {
  slug: string
  name: string
  venue: string | null
  games: string[]
  mature: boolean
  timers: { trivia: number; capFacts: number }
  joinedAt: number
}

function readEvent(): string {
  const raw = read(EVENT_KEY)
  if (!raw) return ''
  try {
    const e = JSON.parse(raw) as GuestEvent
    return Date.now() - e.joinedAt < EVENT_TTL_MS ? raw : ''
  } catch {
    return ''
  }
}

/** The event this phone joined, or null for casual play. */
export function useGuestEvent(): [GuestEvent | null, (e: Omit<GuestEvent, 'joinedAt'> | null) => void] {
  const raw = useSyncExternalStore(subscribe, readEvent, () => '')
  const event = useMemo(() => (raw ? (JSON.parse(raw) as GuestEvent) : null), [raw])
  const set = useCallback((e: Omit<GuestEvent, 'joinedAt'> | null) => write(EVENT_KEY, e ? JSON.stringify({ ...e, joinedAt: Date.now() }) : ''), [])
  return [event, set]
}

export const DEFAULT_TIMERS = { trivia: 20, capFacts: 10 }

/** Anonymous play counter. Best effort, never blocks the game. */
export function countPlay(game: string, field: 'plays' | 'finishes') {
  try {
    const raw = readEvent()
    const event = raw ? (JSON.parse(raw) as GuestEvent).slug : ''
    fetch('/api/gameroom/stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game, field, event }),
      keepalive: true,
    }).catch(() => {})
  } catch {}
}
