'use client'

// An online table: join with a name, wait in the lobby (share the code or
// link), then play. The game view depends on the kind of game. The host can
// change settings, start, remove players, and take everyone back to the lobby.

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Copy, Crown, Globe, LogOut, Radio, Share2, UserMinus, Users } from 'lucide-react'
import { NICK_MAX } from '@/lib/gameroom/filter'
import { gameById } from '@/lib/gameroom/registry'
import type { PublicRoom } from '@/lib/gameroom/rooms/core'
import { Shell } from '../Shell'
import { EndLinks } from '../Common'
import { countPlay, useNickname, useSound } from '../guest'
import { useRoom } from './useRoom'
import { RoomSettings, kindOf } from './RoomSettings'
import { DuelView, PittyView, QuizView, VoteView } from './RoomGames'

export type Send = (op: string, extra?: Record<string, unknown>) => Promise<string>

export function RoomScreen({ code }: { code: string }) {
  const { room, error, missing, live, send, now } = useRoom(code)
  const game = room ? gameById(room.game) : null

  if (missing) {
    return (
      <Shell back="/gameroom/multiplayer">
        <section className="gr-narrow pt-14 grid gap-5 text-center justify-items-center">
          <h1 className="gr-marquee" style={{ fontSize: 36 }}>No table here</h1>
          <p className="gr-muted">Table {code} is closed, or the code is off by a letter. Tables close a few hours after the last move.</p>
          <Link href="/gameroom/multiplayer" className="gr-btn gr-btn-go gr-btn-block">Find a table</Link>
        </section>
      </Shell>
    )
  }

  if (!room || !game) {
    return <Shell back="/gameroom/multiplayer"><section className="gr-narrow pt-16 text-center gr-muted">Pulling up a chair...</section></Shell>
  }

  if (room.you < 0) return <JoinTable room={room} name={game.name} send={send} />

  const me = room.seats[room.you]
  if (me.gone) {
    return (
      <Shell back="/gameroom/multiplayer">
        <section className="gr-narrow pt-14 grid gap-5 text-center justify-items-center">
          <h1 className="gr-marquee" style={{ fontSize: 34 }}>You left this game</h1>
          <p className="gr-muted">{room.status === 'lobby' ? '' : 'When the host takes the table back to the lobby, you can join again.'}</p>
          <Link href="/gameroom/multiplayer" className="gr-btn gr-btn-go gr-btn-block">Back to Multiplayer</Link>
        </section>
      </Shell>
    )
  }

  if (room.status === 'lobby') return <Lobby room={room} name={game.name} send={send} live={live} error={error} />

  const kind = kindOf(room.game)
  const View = { duel: DuelView, pitty: PittyView, quiz: QuizView, vote: VoteView }[kind]
  return (
    <Shell back="/gameroom/multiplayer" focus>
      <section className="gr-wrap pt-3 pb-10 grid gap-4" style={{ maxWidth: 640 }}>
        <TableBar room={room} name={game.name} send={send} live={live} />
        {error && <p className="gr-hint text-center">{error}</p>}
        <View room={room} send={send} now={now} />
        {room.status === 'finished' && <AfterGame room={room} send={send} />}
      </section>
    </Shell>
  )
}

function JoinTable({ room, name, send }: { room: PublicRoom; name: string; send: Send }) {
  const [nick, setNick] = useNickname()
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (nick && !typed) setTyped(nick) }, [nick, typed])
  const full = room.seats.length >= room.max

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const err = await send('join', { name: typed })
    setBusy(false)
    if (err) return setError(err)
    if (!nick && typed.trim()) setNick(typed.trim())
    countPlay(room.game, 'plays')
  }

  if (room.status !== 'lobby') {
    return (
      <Shell back="/gameroom/multiplayer">
        <section className="gr-narrow pt-14 grid gap-5 text-center justify-items-center">
          <p className="gr-eyebrow">{name} · {room.code}</p>
          <h1 className="gr-marquee" style={{ fontSize: 34 }}>Game in progress</h1>
          <p className="gr-muted">This table already started. When the host takes it back to the lobby, you can grab a seat.</p>
          <Link href="/gameroom/multiplayer" className="gr-btn gr-btn-line gr-btn-block">Find another table</Link>
        </section>
      </Shell>
    )
  }

  return (
    <Shell back="/gameroom/multiplayer">
      <form className="gr-narrow pt-10 grid gap-6" onSubmit={submit}>
        <div className="text-center">
          <p className="gr-eyebrow">Table {room.code}</p>
          <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(34px, 10vw, 50px)' }}>{name}</h1>
          <p className="gr-muted mt-2">{room.seats.find(s => s.host)?.name} invited you. {room.seats.length} of {room.max} seats taken.</p>
        </div>
        {room.describe.filter(Boolean).length > 0 && <div className="flex flex-wrap gap-2 justify-center">{room.describe.filter(Boolean).map(d => <span key={d} className="gr-chip">{d}</span>)}</div>}
        <label className="gr-field">
          <span className="gr-label">Your name at the table</span>
          <input className="gr-input" value={typed} maxLength={NICK_MAX} placeholder="Nickname" onChange={e => { setTyped(e.target.value); setError('') }} autoComplete="nickname" autoFocus />
        </label>
        {error && <p className="gr-error" role="alert">{error}</p>}
        <button type="submit" className="gr-btn gr-btn-go gr-btn-block" disabled={busy || full}>{full ? 'Table is full' : busy ? 'Joining...' : 'Take a seat'}</button>
      </form>
    </Shell>
  )
}

function SeatList({ room, send, canKick }: { room: PublicRoom; send: Send; canKick: boolean }) {
  return (
    <div className="gr-card w-full">
      {room.seats.map((s, i) => (
        <div key={i} className="flex items-center justify-between gap-3 px-5 py-3" style={{ borderTop: i ? '1px solid var(--gr-line)' : undefined, opacity: s.gone ? 0.5 : 1 }}>
          <span className="flex items-center gap-2 min-w-0">
            {s.host ? <Crown size={16} style={{ color: 'var(--gr-gold)' }} className="flex-none" /> : <span style={{ width: 16 }} />}
            <span className="font-bold truncate">{s.name}</span>
            {s.you && <span className="gr-chip">You</span>}
            {s.gone && <span className="text-xs gr-muted">left</span>}
          </span>
          {canKick && !s.you && !s.gone && (
            <button type="button" className="gr-iconbtn flex-none" style={{ width: 40, height: 40 }} aria-label={`Remove ${s.name}`}
              onClick={() => { if (confirm(`Remove ${s.name} from the table?`)) void send('kick', { seat: i }) }}><UserMinus size={16} /></button>
          )}
        </div>
      ))}
    </div>
  )
}

function Lobby({ room, name, send, live, error }: { room: PublicRoom; name: string; send: Send; live: boolean; error: string }) {
  const { play: sfx } = useSound()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Record<string, unknown>>(room.settings as Record<string, unknown>)
  const [open, setOpen] = useState(room.visibility === 'open')
  const [msg, setMsg] = useState('')
  const [copied, setCopied] = useState(false)
  const link = typeof window !== 'undefined' ? `${window.location.origin}/gameroom/room/${room.code}` : ''
  const short = room.min - room.seats.length

  // A new player sitting down gets a little chime for everyone already here.
  const [seen, setSeen] = useState(room.seats.length)
  useEffect(() => { if (room.seats.length > seen) sfx('tap'); setSeen(room.seats.length) }, [room.seats.length, seen, sfx])

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: `${name} at the GameRoom`, text: `Join my ${name} table. Code ${room.code}`, url: link })
      else { await navigator.clipboard.writeText(link); setCopied(true) }
    } catch { /* closed the share sheet */ }
  }

  const run = async (op: string, extra?: Record<string, unknown>) => {
    const err = await send(op, extra)
    setMsg(err)
    return !err
  }

  return (
    <Shell back="/gameroom/multiplayer">
      <section className="gr-narrow pt-8 grid gap-5">
        <div className="text-center">
          <p className="gr-eyebrow">{name}</p>
          <p className="gr-label mt-4">Table code</p>
          <p className="gr-marquee gr-lime gr-num" style={{ fontSize: 'clamp(54px, 17vw, 84px)', letterSpacing: '0.08em' }} aria-label={`Code ${room.code.split('').join(' ')}`}>{room.code}</p>
          <div className="flex justify-center gap-2 mt-2">
            <button type="button" className="gr-btn gr-btn-soft gr-btn-sm" onClick={share}><Share2 size={16} />Share link</button>
            <button type="button" className="gr-btn gr-btn-soft gr-btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true) } catch { /* no clipboard */ } }}><Copy size={16} />{copied ? 'Copied' : 'Copy link'}</button>
          </div>
          <p className="gr-hint mt-2">Friends open GameRoom, tap Multiplayer, and type the code. Or just send the link.</p>
        </div>

        <div className="flex items-center justify-between">
          <span className="gr-label flex items-center gap-2"><Users size={16} />{room.seats.length} of {room.max} seats</span>
          <span className="text-xs gr-muted flex items-center gap-1.5"><Radio size={13} style={{ color: live ? 'var(--gr-good)' : 'var(--gr-dim)' }} />{live ? 'Live' : 'Syncing'}{room.visibility === 'open' && <><Globe size={13} className="ml-2" />Open table</>}</span>
        </div>
        <SeatList room={room} send={send} canKick={room.host} />
        {room.describe.filter(Boolean).length > 0 && <div className="flex flex-wrap gap-2">{room.describe.filter(Boolean).map(d => <span key={d} className="gr-chip">{d}</span>)}</div>}

        {room.host && editing && (
          <div className="gr-card gr-card-pad grid gap-5">
            <RoomSettings game={room.game} value={draft} onChange={setDraft} />
            {room.openOk && (
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" className="gr-check" checked={open} onChange={e => setOpen(e.target.checked)} />
                <span className="text-sm">Open table: anyone on the Multiplayer page can join</span>
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className="gr-btn gr-btn-line" onClick={() => { setEditing(false); setDraft(room.settings as Record<string, unknown>) }}>Cancel</button>
              <button type="button" className="gr-btn gr-btn-go" onClick={async () => { if (await run('settings', { settings: draft, open })) setEditing(false) }}>Save</button>
            </div>
          </div>
        )}

        {(msg || error) && <p className="gr-error" role="alert">{msg || error}</p>}

        {room.host ? (
          <div className="grid gap-3">
            <button type="button" className="gr-btn gr-btn-go gr-btn-block" disabled={short > 0} onClick={async () => { if (await run('start')) sfx('go') }}>
              {short > 0 ? `Waiting for ${short} more ${short === 1 ? 'player' : 'players'}` : 'Start the game'}
            </button>
            {!editing && <button type="button" className="gr-btn gr-btn-soft gr-btn-sm justify-self-center" onClick={() => { setDraft(room.settings as Record<string, unknown>); setOpen(room.visibility === 'open'); setEditing(true) }}>Change settings</button>}
          </div>
        ) : (
          <p className="text-center gr-muted">Waiting for {room.seats.find(s => s.host)?.name} to start the game.</p>
        )}
        <button type="button" className="gr-btn gr-btn-line gr-btn-sm justify-self-center" onClick={async () => { if (confirm('Leave this table?')) { await send('leave'); window.location.href = '/gameroom/multiplayer' } }}><LogOut size={16} />Leave table</button>
      </section>
    </Shell>
  )
}

function TableBar({ room, name, send, live }: { room: PublicRoom; name: string; send: Send; live: boolean }) {
  const [menu, setMenu] = useState(false)
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="gr-eyebrow truncate">{name} · {room.code}</span>
        <span className="flex items-center gap-2">
          <Radio size={13} style={{ color: live ? 'var(--gr-good)' : 'var(--gr-dim)' }} aria-label={live ? 'Live' : 'Syncing'} />
          <button type="button" className="gr-btn gr-btn-soft gr-btn-sm" style={{ minHeight: 34, padding: '4px 12px' }} onClick={() => setMenu(!menu)} aria-expanded={menu}><Users size={15} />{room.seats.filter(s => !s.gone).length}</button>
        </span>
      </div>
      {menu && (
        <div className="grid gap-3">
          <SeatList room={room} send={send} canKick={room.host} />
          {room.host && <p className="gr-hint">Remove someone who walked away. In Pitty Pat the computer plays their seat.</p>}
          <button type="button" className="gr-btn gr-btn-line gr-btn-sm justify-self-center" onClick={async () => { if (confirm('Leave this game?')) { await send('leave'); window.location.href = '/gameroom/multiplayer' } }}><LogOut size={16} />Leave game</button>
        </div>
      )}
    </div>
  )
}

function AfterGame({ room, send }: { room: PublicRoom; send: Send }) {
  const [counted, setCounted] = useState(false)
  useEffect(() => { if (!counted) { countPlay(room.game, 'finishes'); setCounted(true) } }, [counted, room.game])
  return (
    <div className="grid gap-3">
      {room.host
        ? <button type="button" className="gr-btn gr-btn-go gr-btn-block" onClick={() => void send('rematch')}>Back to the lobby</button>
        : <p className="text-center gr-muted">{room.seats.find(s => s.host && !s.gone)?.name ?? 'The host'} can take the table back to the lobby for another round.</p>}
      <EndLinks />
    </div>
  )
}
