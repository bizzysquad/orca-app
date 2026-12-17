'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Users } from 'lucide-react'
import { GAMES, gameById, type GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './_components/Shell'
import { gameHref } from './_components/GameCard'
import { GameTile } from './_components/GameTile'
import { CategoryStrip } from './_components/CategoryStrip'
import { useRecent } from './_components/guest'

const PLAYABLE = GAMES.filter(g => g.status !== 'soon')
// Shown as Popular until enough real plays come in.
const HOUSE_PICKS = ['spades', 'domino-lounge', 'four-in-a-row', 'pick-your-poison', 'dice-district', 'hot-seat']

export default function GameRoomHome() {
  const router = useRouter()
  const recentIds = useRecent()
  const [popularIds, setPopularIds] = useState<string[]>([])

  useEffect(() => {
    fetch('/api/gameroom/stats').then(r => r.json()).then(d => { if (Array.isArray(d.popular)) setPopularIds(d.popular) }).catch(() => {})
  }, [])

  const recent = recentIds.map(gameById).filter((g): g is GameInfo => !!g && g.status !== 'soon').slice(0, 3)
  const popular = useMemo(() => {
    const ids = [...popularIds, ...HOUSE_PICKS].filter((id, i, a) => a.indexOf(id) === i)
    return ids.map(gameById).filter((g): g is GameInfo => !!g && g.status !== 'soon').slice(0, 6)
  }, [popularIds])

  const quickPlay = () => {
    const pool = PLAYABLE.filter(g => g.status === 'ready')
    const g = pool[Math.floor(Math.random() * pool.length)]
    if (g) router.push(gameHref(g))
  }

  return (
    <Shell active="home" cta={false}>
      <section className="gr-hero">
        <div className="gr-wrap">
          <h1 className="gr-hero-title">Good times start here.</h1>
          <p className="gr-hero-sub">Free games. No account needed.</p>
          <div className="gr-hero-cta">
            <button type="button" className="gr-btn gr-btn-go" onClick={quickPlay}>Quick play<ArrowRight size={20} /></button>
            <Link href="/gameroom/multiplayer" className="gr-btn gr-btn-line"><Users size={20} />Play with friends</Link>
          </div>
        </div>
      </section>

      <section className="gr-wrap pb-7">
        <CategoryStrip />
      </section>

      {recent.length > 0 && <Grid title="Jump back in" games={recent} />}
      <Grid title="Popular games" games={popular} />
    </Shell>
  )
}

function Grid({ title, games }: { title: string; games: GameInfo[] }) {
  if (!games.length) return null
  return (
    <section className="gr-wrap pb-6" aria-label={title}>
      <h2 className="gr-head mb-3">{title}</h2>
      <div className="gr-lounge">{games.map(g => <GameTile key={g.id} game={g} />)}</div>
    </section>
  )
}
