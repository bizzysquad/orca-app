'use client'

// Names for Pass & Play. Optional; blank seats get "Player N".

import { Plus, X } from 'lucide-react'
import { checkNickname, NICK_MAX } from '@/lib/gameroom/filter'

export function cleanPlayers(names: string[]): { ok: true; players: string[] } | { ok: false; error: string } {
  const players: string[] = []
  for (let i = 0; i < names.length; i++) {
    const raw = names[i].trim()
    if (!raw) { players.push(`Player ${i + 1}`); continue }
    const check = checkNickname(raw)
    if (!check.ok) return { ok: false, error: `${raw}: ${check.error.toLowerCase()}` }
    players.push(check.nick)
  }
  return { ok: true, players }
}

export function PlayerList({ names, onChange, min, max }: { names: string[]; onChange: (n: string[]) => void; min: number; max: number }) {
  return (
    <div className="grid gap-2">
      {names.map((n, i) => (
        <div key={i} className="flex gap-2">
          <input
            className="gr-input"
            value={n}
            maxLength={NICK_MAX}
            placeholder={`Player ${i + 1}`}
            aria-label={`Player ${i + 1} name`}
            onChange={e => { const next = names.slice(); next[i] = e.target.value; onChange(next) }}
          />
          {names.length > min && (
            <button type="button" className="gr-iconbtn flex-none" style={{ width: 52, height: 52 }} aria-label={`Remove player ${i + 1}`} onClick={() => onChange(names.filter((_, j) => j !== i))}>
              <X size={18} />
            </button>
          )}
        </div>
      ))}
      {names.length < max && (
        <button type="button" className="gr-btn gr-btn-soft gr-btn-sm justify-self-start" onClick={() => onChange([...names, ''])}>
          <Plus size={16} />Add player
        </button>
      )}
    </div>
  )
}
