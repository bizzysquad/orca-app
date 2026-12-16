'use client'

// The host's settings for an online table, per kind of game. The server
// cleans whatever comes in again, so this is only the friendly front.

import { Check } from 'lucide-react'
import { TRIVIA_CATEGORIES } from '@/lib/gameroom/content/trivia'
import { FIXED_CAT } from '@/lib/gameroom/rooms/quiz'
import { deckList, voteKind } from '@/lib/gameroom/rooms/vote'

export type RoomKind = 'duel' | 'pitty' | 'quiz' | 'vote'

const QUIZ_GAMES = ['culture-check', 'who-am-i', 'before-or-after', 'one-doesnt-belong', 'finish-the-phrase', 'cap-or-facts']

export function kindOf(game: string): RoomKind {
  if (game === 'pitty-pat') return 'pitty'
  if (QUIZ_GAMES.includes(game)) return 'quiz'
  if (voteKind(game)) return 'vote'
  return 'duel'
}

export function defaultSettings(game: string): Record<string, unknown> {
  const k = kindOf(game)
  if (k === 'pitty') return { target: 3 }
  if (k === 'quiz') return { cats: TRIVIA_CATEGORIES.map(c => c.id), count: 10, diff: 'mixed' }
  if (k === 'vote') return { decks: deckList(game).filter(d => !d.mature).map(d => d.id), adult: false, count: 10 }
  return {}
}

function Seg({ label, value, options, onChange, show }: { label: string; value: unknown; options: (string | number)[]; onChange: (v: any) => void; show?: (v: any) => string }) {
  return (
    <div className="gr-field">
      <span className="gr-label">{label}</span>
      <div className="gr-seg">{options.map(o => <button key={String(o)} type="button" aria-pressed={value === o} onClick={() => onChange(o)}>{show ? show(o) : String(o)}</button>)}</div>
    </div>
  )
}

export function RoomSettings({ game, value, onChange }: { game: string; value: Record<string, unknown>; onChange: (v: Record<string, unknown>) => void }) {
  const k = kindOf(game)
  const set = (patch: Record<string, unknown>) => onChange({ ...value, ...patch })

  if (k === 'duel') return <p className="gr-muted text-sm">Two players. Winner of each board goes on the series score.</p>

  if (k === 'pitty') return <Seg label="Hands to win" value={value.target} options={[1, 3, 5]} onChange={v => set({ target: v })} />

  if (k === 'quiz') {
    const cats = (value.cats as string[]) || []
    const hub = game === 'culture-check'
    return (
      <div className="grid gap-5">
        <Seg label="Questions" value={value.count} options={[10, 15, 20]} onChange={v => set({ count: v })} />
        {game !== 'cap-or-facts' && <Seg label="Difficulty" value={value.diff} options={['mixed', 'e', 'm', 'h']} onChange={v => set({ diff: v })} show={v => ({ mixed: 'Mixed', e: 'Easy', m: 'Medium', h: 'Hard' } as Record<string, string>)[v]} />}
        {hub && !FIXED_CAT[game] && (
          <fieldset className="gr-field">
            <legend className="gr-label mb-2">Categories</legend>
            <div className="flex flex-wrap gap-2">
              {TRIVIA_CATEGORIES.map(c => {
                const on = cats.includes(c.id)
                return (
                  <button key={c.id} type="button" aria-pressed={on} className={`gr-btn gr-btn-sm ${on ? 'gr-btn-go' : 'gr-btn-soft'}`}
                    onClick={() => set({ cats: on ? cats.filter(x => x !== c.id) : [...cats, c.id] })}>{c.label}</button>
                )
              })}
            </div>
          </fieldset>
        )}
      </div>
    )
  }

  const decks = deckList(game)
  const chosen = (value.decks as string[]) || []
  const adult = value.adult === true
  const mature = decks.find(d => d.mature)
  return (
    <div className="grid gap-5">
      <fieldset className="gr-field">
        <legend className="gr-label mb-2">Decks</legend>
        <div className="grid gap-2">
          {decks.map(d => {
            const on = chosen.includes(d.id)
            const locked = d.mature && !adult
            return (
              <button key={d.id} type="button" aria-pressed={on} disabled={locked}
                onClick={() => set({ decks: on ? chosen.filter(x => x !== d.id) : [...chosen, d.id] })}
                className={`gr-btn ${on ? 'gr-btn-go' : 'gr-btn-soft'} justify-between text-left`} style={{ borderRadius: 16, minHeight: 56, opacity: locked ? 0.5 : 1 }}>
                <span className="grid">
                  <span>{d.label}{d.mature && <span className="ml-2 text-xs font-black opacity-70">21+</span>}</span>
                  {'blurb' in d && <span className="text-sm font-medium" style={{ opacity: 0.75 }}>{(d as { blurb: string }).blurb}</span>}
                </span>
                {on && <Check size={20} />}
              </button>
            )
          })}
        </div>
        {mature && (
          <label className="flex items-center gap-3 mt-3 cursor-pointer">
            <input type="checkbox" className="gr-check" checked={adult}
              onChange={e => set({ adult: e.target.checked, decks: e.target.checked ? chosen : chosen.filter(id => !decks.find(d => d.id === id)?.mature) })} />
            <span className="text-sm">Everyone joining is 21 or older (unlocks {mature.label})</span>
          </label>
        )}
      </fieldset>
      <Seg label="Cards" value={value.count} options={[10, 15, 20]} onChange={v => set({ count: v })} />
    </div>
  )
}
