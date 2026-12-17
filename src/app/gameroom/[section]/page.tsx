import { notFound, redirect } from 'next/navigation'
import { CATEGORIES, GAMES, MODE_LABEL, OLD_SECTIONS } from '@/lib/gameroom/registry'
import { Shell } from '../_components/Shell'
import { GameTile } from '../_components/GameTile'
import { CategoryStrip } from '../_components/CategoryStrip'
import { JoinBox } from '../_components/room/JoinBox'

// One page per GameRoom section: /gameroom/cards, /arcade, /trivia, /party
// and /multiplayer (built from each game's modes). Old section links redirect.

export const dynamicParams = false

export function generateStaticParams() {
  return [...CATEGORIES.map(c => ({ section: c.slug })), ...Object.keys(OLD_SECTIONS).map(section => ({ section })), { section: 'multiplayer' }]
}

export function generateMetadata({ params }: { params: { section: string } }) {
  const c = CATEGORIES.find(x => x.slug === params.section)
  return { title: `${c ? c.label : 'Multiplayer'} | GameRoom` }
}

const ready = GAMES.filter(g => g.status !== 'soon')

export default function SectionPage({ params }: { params: { section: string } }) {
  if (params.section === 'multiplayer') return <Multiplayer />
  if (OLD_SECTIONS[params.section]) redirect(`/gameroom/${OLD_SECTIONS[params.section]}`)
  const cat = CATEGORIES.find(c => c.slug === params.section)
  if (!cat) notFound()
  const list = ready.filter(g => g.cat === cat.id)
  return (
    <Shell active={cat.id}>
      <section className="gr-wrap pt-6 pb-5">
        <CategoryStrip active={cat.id} />
      </section>
      <section className="gr-wrap pb-5">
        <h1 className="gr-page-title">{cat.label}</h1>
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
        <h1 className="gr-page-title">Multiplayer</h1>
        <p className="gr-muted mt-2 max-w-xl">Play friends on their own phones, or pass one phone around the table.</p>
      </section>
      <section className="gr-wrap pb-6" aria-labelledby="mp-join">
        <h2 id="mp-join" className="gr-head mb-3">Join a table</h2>
        <JoinBox />
      </section>
      <section className="gr-wrap pb-6" aria-labelledby="mp-online">
        <h2 id="mp-online" className="gr-head mb-1">Open a table</h2>
        <p className="gr-muted text-sm mb-3">Pick a game, send the code, everyone plays from their own phone.</p>
        <div className="gr-lounge">
          {tables.map(g => <GameTile key={g.id} game={g} href={`/gameroom/online/${g.id}`} />)}
          {elsewhere.map(g => <GameTile key={g.id} game={g} />)}
        </div>
      </section>
      <section className="gr-wrap pb-8" aria-labelledby="mp-pass">
        <h2 id="mp-pass" className="gr-head mb-1">{MODE_LABEL.pass}</h2>
        <p className="gr-muted text-sm mb-3">One phone, the whole table. Hands and picks stay hidden when they need to.</p>
        <div className="gr-lounge">{samePhone.map(g => <GameTile key={g.id} game={g} />)}</div>
      </section>
    </Shell>
  )
}
