'use client'

// Finish the Story: the phone deals an opening line, then everyone adds the
// next line in turn. In blind mode you only see the line right before yours,
// and a twist word keeps it weird. The end reveals the whole story with
// everyone's name on their line. Nothing typed leaves the phone.

import { useEffect, useState } from 'react'
import { BookOpen, Copy, RefreshCw, RotateCcw, Settings2, Volume2 } from 'lucide-react'
import { STORY_STARTS, TWISTS, VIBES, type SocialCard } from '@/lib/gameroom/content/social'
import { LINE_MAX, cleanLine, dealFrom, shuffled, writerFor } from '@/lib/gameroom/social'
import type { GameInfo } from '@/lib/gameroom/registry'
import { Shell } from './Shell'
import { PlayerList, cleanPlayers } from './Players'
import { DeckPicker, EndLinks, GameIntro, Handoff, Seg, useDecks, useNames } from './Common'
import { countPlay, useSound } from './guest'

const LINES = [1, 2, 3]

export function StoryGame({ game }: { game: GameInfo }) {
  const { play: sfx } = useSound()
  const decks = useDecks(VIBES, ['friendly', 'funny'])
  const [names, setNames] = useNames(2)
  const [each, setEach] = useState(2)
  const [blind, setBlind] = useState(true)
  const [twist, setTwist] = useState(true)

  const [phase, setPhase] = useState<'setup' | 'open' | 'cover' | 'write' | 'story'>('setup')
  const [players, setPlayers] = useState<string[]>([])
  const [starts, setStarts] = useState<SocialCard[]>([])
  const [startAt, setStartAt] = useState(0)
  const [twists, setTwists] = useState<string[]>([])
  const [story, setStory] = useState<{ who: number; text: string }[]>([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [canSpeak, setCanSpeak] = useState(false)

  useEffect(() => {
    const ok = typeof window !== 'undefined' && 'speechSynthesis' in window
    setCanSpeak(ok)
    // Stop reading if they leave the page mid story.
    return () => { if (ok) window.speechSynthesis.cancel() }
  }, [])

  const begin = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!decks.chosen.length) return decks.setError('Pick at least one vibe')
    const check = cleanPlayers(names)
    if (!check.ok) return decks.setError(check.error)
    setPlayers(check.players)
    setStarts(dealFrom(STORY_STARTS, decks.chosen, Math.random))
    setStartAt(0)
    setTwists(shuffled(TWISTS, Math.random))
    setStory([])
    setDraft('')
    setCopied(false)
    setPhase('open')
    countPlay(game.id, 'plays')
  }

  const total = each * players.length
  const turn = story.length
  const writer = writerFor(turn, players.length)
  const opener = starts[startAt % Math.max(1, starts.length)]?.text || ''
  const word = twists[turn % Math.max(1, twists.length)]

  const toWriter = () => setPhase(players.length > 1 ? 'cover' : 'write')

  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const text = cleanLine(draft)
    if (text.length < 3) return setError('Add at least a few words')
    const next = [...story, { who: writer, text }]
    setStory(next)
    setDraft('')
    setError('')
    sfx('tap')
    if (next.length >= total) {
      setPhase('story')
      countPlay(game.id, 'finishes')
      sfx('win')
      return
    }
    toWriter()
  }

  const fullText = [opener, ...story.map(s => s.text)].join(' ')

  const speak = () => {
    try {
      window.speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(fullText)
      u.rate = 0.95
      window.speechSynthesis.speak(u)
    } catch { /* reading aloud is a bonus */ }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${fullText}\n\nWritten at the GameRoom`)
      setCopied(true)
    } catch { setCopied(false) }
  }

  if (phase === 'setup') {
    return (
      <Shell back="/gameroom/games">
        <form className="gr-narrow pt-8 grid gap-6" onSubmit={begin}>
          <GameIntro game={game} />
          <DeckPicker state={decks} legend="Pick the vibe" />
          <div className="gr-field">
            <span className="gr-label">Who is writing?</span>
            <PlayerList names={names} onChange={n => { setNames(n); decks.setError('') }} min={1} max={10} />
          </div>
          <Seg label="Lines each" value={each} options={LINES} onChange={setEach} />
          <div className="gr-field">
            <span className="gr-label">House rules</span>
            <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" className="gr-check" checked={blind} onChange={e => setBlind(e.target.checked)} /><span className="text-sm">Blind mode: you only see the line before yours</span></label>
            <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" className="gr-check" checked={twist} onChange={e => setTwist(e.target.checked)} /><span className="text-sm">Twist words: each writer gets a word to work in</span></label>
          </div>
          {decks.error && <p className="gr-error" role="alert">{decks.error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">Start</button>
        </form>
      </Shell>
    )
  }

  if (phase === 'open') {
    return (
      <Shell back="/gameroom/games" focus>
        <section className="gr-narrow pt-8 grid gap-5">
          <div className="text-center"><BookOpen size={38} className="gr-lime mx-auto" /><p className="gr-eyebrow mt-2">Once upon a time</p></div>
          <div className="gr-frame rounded-[20px] p-7 gr-pop" key={startAt} style={{ boxShadow: '0 0 32px -14px var(--gr-gold)' }}>
            <p className="font-extrabold" style={{ fontSize: 'clamp(22px, 6.4vw, 30px)', lineHeight: 1.3 }}>{opener}</p>
          </div>
          <p className="gr-muted text-center">Read it out loud. {players.length > 1 ? `${players[0]} writes what happens next.` : 'You write what happens next.'}</p>
          <div className="grid grid-cols-[auto_1fr] gap-3">
            <button type="button" className="gr-btn gr-btn-line" aria-label="Different opening line" onClick={() => setStartAt(startAt + 1)}><RefreshCw size={18} /></button>
            <button type="button" className="gr-btn gr-btn-go" onClick={toWriter}>Let&apos;s write</button>
          </div>
        </section>
      </Shell>
    )
  }

  if (phase === 'cover') {
    return <Shell back="/gameroom/games" focus><Handoff name={players[writer]} note={blind ? 'You only get to see the line before yours.' : 'Read the story so far, then add your line.'} onReady={() => setPhase('write')} /></Shell>
  }

  if (phase === 'write') {
    const before = story.length ? story[story.length - 1].text : opener
    const last = turn + 1 >= total
    return (
      <Shell back="/gameroom/games" focus>
        <form className="gr-narrow pt-6 grid gap-4" onSubmit={add}>
          <div className="flex justify-between"><span className="gr-eyebrow">{players[writer]}</span><span className="gr-muted text-sm font-bold gr-num">Line {turn + 1} of {total}</span></div>
          <div className="gr-card gr-card-pad grid gap-2" style={{ borderColor: 'var(--gr-line-hi)' }}>
            <p className="gr-label">{blind ? 'The line before yours' : 'The story so far'}</p>
            {blind ? <p className="font-bold" style={{ fontSize: 19, lineHeight: 1.35 }}>{before}</p> : (
              <p style={{ fontSize: 17, lineHeight: 1.45 }}>{opener} {story.map((s, i) => <span key={i}>{s.text} </span>)}</p>
            )}
          </div>
          {twist && <p className="text-center">Work in the word <b className="gr-lime">{word}</b></p>}
          <textarea className="gr-input" rows={3} maxLength={LINE_MAX} value={draft} autoFocus placeholder={last ? 'Bring it home. How does it end?' : 'What happens next?'} aria-label="Your line"
            onChange={e => { setDraft(e.target.value); setError('') }} style={{ resize: 'none' }} />
          <p className="gr-hint text-right gr-num">{draft.length} / {LINE_MAX}</p>
          {error && <p className="gr-error" role="alert">{error}</p>}
          <button type="submit" className="gr-btn gr-btn-go gr-btn-block">{last ? 'Finish the story' : 'Add my line'}</button>
        </form>
      </Shell>
    )
  }

  return (
    <Shell back="/gameroom/games" focus>
      <section className="gr-narrow pt-8 grid gap-5">
        <div className="text-center"><p className="gr-eyebrow">The whole story</p><h1 className="gr-marquee mt-1" style={{ fontSize: 34 }}>The big reveal</h1></div>
        <div className="gr-card gr-card-pad grid gap-3 gr-pop" style={{ borderColor: 'var(--gr-line-hi)' }}>
          <p className="font-bold" style={{ fontSize: 18, lineHeight: 1.45 }}>{opener}</p>
          {story.map((s, i) => (
            <p key={i} style={{ fontSize: 18, lineHeight: 1.45 }}>{s.text} <span className="gr-story-by">{players[s.who]}</span></p>
          ))}
          <p className="gr-marquee gr-italic text-center" style={{ color: 'var(--gr-gold)', fontSize: 20 }}>The end</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {canSpeak && <button type="button" className="gr-btn gr-btn-soft" onClick={speak}><Volume2 size={18} />Read it</button>}
          <button type="button" className={`gr-btn gr-btn-soft ${canSpeak ? '' : 'col-span-2'}`} onClick={copy}><Copy size={18} />{copied ? 'Copied' : 'Copy'}</button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="gr-btn gr-btn-line" onClick={() => setPhase('setup')}><Settings2 size={18} />Change</button>
          <button type="button" className="gr-btn gr-btn-go" onClick={() => begin()}><RotateCcw size={18} />New story</button>
        </div>
        <EndLinks />
      </section>
    </Shell>
  )
}
