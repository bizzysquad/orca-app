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

export type Sfx = 'tap' | 'drop' | 'win' | 'lose' | 'draw' | 'right' | 'wrong' | 'tick' | 'go'

let ctx: AudioContext | null = null

const NOTES: Record<Sfx, [number, number][]> = {
  tap: [[660, 0.05]],
  drop: [[220, 0.07], [180, 0.06]],
  win: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.22]],
  lose: [[392, 0.14], [330, 0.14], [262, 0.26]],
  draw: [[440, 0.12], [440, 0.16]],
  right: [[784, 0.08], [1047, 0.14]],
  wrong: [[233, 0.2]],
  tick: [[880, 0.05]],
  go: [[988, 0.07], [1319, 0.12]],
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

// ─── recently played ──────────────────────────────────────────────────────

const RECENT_KEY = 'gr-recent'
const RECENT_MAX = 8

function readRecent(): string {
  return read(RECENT_KEY) || ''
}

/** Game ids this phone played, newest first. */
export function useRecent(): string[] {
  const raw = useSyncExternalStore(subscribe, readRecent, () => '')
  return useMemo(() => {
    try { const list = JSON.parse(raw || '[]'); return Array.isArray(list) ? list.filter((x: unknown) => typeof x === 'string') : [] } catch { return [] }
  }, [raw])
}

function pushRecent(game: string) {
  try {
    const list: string[] = JSON.parse(read(RECENT_KEY) || '[]')
    write(RECENT_KEY, JSON.stringify([game, ...list.filter(x => x !== game)].slice(0, RECENT_MAX)))
  } catch {
    write(RECENT_KEY, JSON.stringify([game]))
  }
}

// Live events were retired; forget any event a phone joined before.
if (typeof window !== 'undefined') { try { localStorage.removeItem('gr-event') } catch {} }

export const DEFAULT_TIMERS = { trivia: 20, capFacts: 10 }

/** Anonymous play counter. Best effort, never blocks the game. */
export function countPlay(game: string, field: 'plays' | 'finishes') {
  try {
    if (field === 'plays') pushRecent(game)
    fetch('/api/gameroom/stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game, field }),
      keepalive: true,
    }).catch(() => {})
  } catch {}
}

// ─── trivia memory (this phone only) ───────────────────────────────────────

const SEEN_KEY = 'gr-seen'
const SEEN_MAX = 400
const BEST_KEY = 'gr-best'

/** Question ids this phone has played lately, oldest first. */
export function readSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch { return [] }
}

export function markSeen(ids: string[]) {
  try {
    const keep = readSeen().filter(id => !ids.includes(id))
    localStorage.setItem(SEEN_KEY, JSON.stringify([...keep, ...ids].slice(-SEEN_MAX)))
  } catch {}
}

/** Best solo score per key (game and mode). */
export function readBest(key: string): number {
  try {
    const v = JSON.parse(localStorage.getItem(BEST_KEY) || '{}')
    return typeof v?.[key] === 'number' ? v[key] : 0
  } catch { return 0 }
}

/** Saves the score if it beats the best. Returns true for a new best. */
export function saveBest(key: string, score: number): boolean {
  try {
    const v = JSON.parse(localStorage.getItem(BEST_KEY) || '{}') || {}
    if (score <= 0 || (typeof v[key] === 'number' && v[key] >= score)) return false
    v[key] = score
    localStorage.setItem(BEST_KEY, JSON.stringify(v))
    return true
  } catch { return false }
}
