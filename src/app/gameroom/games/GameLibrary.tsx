'use client'

import Link from 'next/link'
import { CATEGORIES, GAMES } from '@/lib/gameroom/registry'
import { GameTile } from '../_components/GameTile'

export function GameLibrary() {
  const playable = GAMES.filter(g => g.status !== 'soon')
  return (
    <>
      {CATEGORIES.map(c => {
        const list = playable.filter(g => g.cat === c.id)
        if (!list.length) return null
        return (
          <section key={c.id} className="gr-wrap py-4" aria-label={c.label}>
            <div className="gr-row-head">
              <h2 className="gr-head">{c.label}</h2>
              <Link href={`/gameroom/${c.slug}`}>See all</Link>
            </div>
            <div className="gr-lounge">{list.map(g => <GameTile key={g.id} game={g} />)}</div>
          </section>
        )
      })}
    </>
  )
}
