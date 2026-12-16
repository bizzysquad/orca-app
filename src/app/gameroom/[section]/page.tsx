import { notFound } from 'next/navigation'
import { CATEGORIES, GAMES, MODE_LABEL } from '@/lib/gameroom/registry'
import { Shell } from '../_components/Shell'
import { GameTile } from '../_components/GameTile'
import { JoinBox } from '../_components/room/JoinBox'

// One page per GameRoom section: /gameroom/cards, /arcade, /trivia, /party,
// /date-night and /multiplayer (built from each game's modes).

export const dynamicParams = false

export function generateStaticParams() {
  return [...CATEGORIES.map(c => ({ section: c.slug })), { section: 'multiplayer' }]
}

export function generateMetadata({ params }: { params: { section: string } }) {
  const c = CATEGORIES.find(x => x.slug === params.section)
  return { title: `${c ? c.label : 'Multiplayer'} | GameRoom` }
}

const ready = GAMES.filter(g => g.status !== 'soon')

export default function SectionPage({ params }: { params: { section: string } }) {
  if (params.section === 'multiplayer') return <Multiplayer />
  const cat = CATEGORIES.find(c => c.slug === params.section)
  if (!cat) notFound()
  const list = ready.filter(g => g.cats.includes(cat.id))
  return (
    <Shell active={cat.id}>
      <section className="gr-wrap pt-6 pb-4">
        <h1 className="gr-marquee" style={{ fontSize: 'clamp(38px, 11vw, 64px)' }}>{cat.label}</h1>
        <p className="gr-muted mt-2 max-w-xl">{cat.blurb}</p>
      </section>
      <section className="gr-wrap pb-8">
        <div className="gr-lounge">{list.map(g => <GameTile key={g.id} game={g} />)}</div>
      </section>
    </Shell>
  )
}

function Multiplayer() {
  const online = ready.filter(g => g.modes.includes('online'))
  const tables = online.filter(g => g.status === 'ready')
  const elsewhere = online.filter(g => g.status !== 'ready')
  const samePhone = ready.filter(g => g.modes.includes('pass'))
  return (
    <Shell active="multiplayer">
      <section className="gr-wrap pt-6 pb-4">
        <h1 className="gr-marquee" style={{ fontSize: 'clamp(38px, 11vw, 64px)' }}>Multiplayer</h1>
        <p className="gr-muted mt-2 max-w-xl">Play friends on their own phones, or pass one phone around the table.</p>
      </section>
      <section className="gr-wrap pb-6" aria-labelledby="mp-join">
        <div className="gr-row-head"><h2 id="mp-join">Join a table</h2></div>
        <JoinBox />
      </section>
      <section className="gr-wrap pb-6" aria-labelledby="mp-online">
        <div className="gr-row-head"><h2 id="mp-online">Open a table</h2></div>
        <p className="gr-muted text-sm mb-3">Pick a game, send the code, everyone plays from their own phone.</p>
        <div className="gr-lounge">
          {tables.map(g => <GameTile key={g.id} game={g} href={`/gameroom/online/${g.id}`} />)}
          {elsewhere.map(g => <GameTile key={g.id} game={g} />)}
        </div>
      </section>
      <section className="gr-wrap pb-8" aria-labelledby="mp-pass">
        <div className="gr-row-head"><h2 id="mp-pass">{MODE_LABEL.pass}</h2></div>
        <p className="gr-muted text-sm mb-3">One phone, the whole table. Hands and picks stay hidden when they need to.</p>
        <div className="gr-lounge">{samePhone.map(g => <GameTile key={g.id} game={g} />)}</div>
      </section>
    </Shell>
  )
}
