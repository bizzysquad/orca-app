'use client'

// Open an online table: pick a name and the settings, get a code to share.

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Globe, Lock } from 'lucide-react'
import { NICK_MAX } from '@/lib/gameroom/filter'
import { roomGame } from '@/lib/gameroom/rooms/core'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from '../Shell'
import { useNickname } from '../guest'
import { openTable } from './useRoom'
import { RoomSettings, defaultSettings } from './RoomSettings'

export function OpenTable({ game }: { game: GameInfo }) {
  const router = useRouter()
  const [nick, setNick] = useNickname()
  const [name, setName] = useState('')
  const [settings, setSettings] = useState<Record<string, unknown>>(() => defaultSettings(game.id))
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const m = roomGame(game.id)

  useEffect(() => { if (nick && !name) setName(nick) }, [nick, name])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const r = await openTable(game.id, name, settings, open)
    if (r.code) {
      if (!nick && name.trim()) setNick(name.trim())
      router.push(`/gameroom/room/${r.code}`)
      return
    }
    setError(r.error || 'Could not open a table')
    setBusy(false)
  }

  return (
    <Shell back={`/gameroom/play/${game.id}`}>
      <form className="gr-narrow pt-8 grid gap-6" onSubmit={submit}>
        <div>
          <p className="gr-eyebrow">Online · {m ? (m.min === m.max ? `${m.min} players` : `${m.min} to ${m.max} players`) : ''}</p>
          <h1 className="gr-marquee mt-2" style={{ fontSize: 'clamp(34px, 10vw, 52px)' }}>{game.name}</h1>
          <p className="gr-muted mt-3">Open a table, send the code, and everybody plays from their own phone.</p>
        </div>
        <label className="gr-field">
          <span className="gr-label">Your name at the table</span>
          <input className="gr-input" value={name} maxLength={NICK_MAX} placeholder="Nickname" onChange={e => { setName(e.target.value); setError('') }} autoComplete="nickname" />
        </label>
        <RoomSettings game={game.id} value={settings} onChange={setSettings} />
        {m?.openOk && (
          <div className="gr-field">
            <span className="gr-label">Who can join?</span>
            <div className="gr-seg">
              <button type="button" aria-pressed={!open} onClick={() => setOpen(false)}><Lock size={15} className="inline mr-1.5 -mt-0.5" />Code only</button>
              <button type="button" aria-pressed={open} onClick={() => setOpen(true)}><Globe size={15} className="inline mr-1.5 -mt-0.5" />Open table</button>
            </div>
            <p className="gr-hint">{open ? 'Anyone on the Multiplayer page can grab a seat.' : 'Only people you send the code or link to.'}</p>
          </div>
        )}
        {error && <p className="gr-error" role="alert">{error}</p>}
        <button type="submit" className="gr-btn gr-btn-go gr-btn-block" disabled={busy}>{busy ? 'Opening...' : 'Open the table'}</button>
      </form>
    </Shell>
  )
}
