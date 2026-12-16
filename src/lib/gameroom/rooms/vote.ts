// Online voting games: Would You Rather, Who's Most Likely To, Red Flag or
// Green Flag and This or That. Everyone votes on their own phone; nobody sees
// a vote until everyone still at the table is in (or someone calls the
// reveal). The 21+ decks only deal when the host confirmed the table is 21+.

import { POISON_CARDS, POISON_DECKS } from '../content/poison.ts'
import { FLAGS, LIKELY, THIS_THAT, VIBES } from '../content/social.ts'
import { int, obj, RoomError, type Ctx, type RoomGame } from './types.ts'

type Kind = 'poison' | 'likely' | 'flags' | 'thisthat'
interface Card { id: string; deck: string; text?: string; a?: string; b?: string }
interface DeckInfo { id: string; label: string; mature: boolean }

const KIND: Record<string, Kind> = {
  'pick-your-poison': 'poison', 'most-likely-to': 'likely', 'red-flag-green-flag': 'flags', 'this-or-that': 'thisthat',
}
const BANK: Record<Kind, { decks: readonly DeckInfo[]; cards: readonly Card[] }> = {
  poison: { decks: POISON_DECKS, cards: POISON_CARDS },
  likely: { decks: VIBES, cards: LIKELY },
  flags: { decks: VIBES, cards: FLAGS },
  thisthat: { decks: VIBES, cards: THIS_THAT },
}
const COUNTS = [10, 15, 20]
export const FLAG_OPTIONS = ['Red flag', 'Green flag']

export interface VoteRoom {
  kind: Kind
  cards: Card[]
  i: number
  votes: (number | null)[]
  shown: boolean
  /** Votes per card once shown, -1 for no vote. */
  history: number[][]
  done: boolean
}

interface VoteSet { decks: string[]; adult: boolean; count: number }

export function voteKind(gameId: string): Kind | null {
  return KIND[gameId] ?? null
}

export function deckList(gameId: string): readonly DeckInfo[] {
  const k = KIND[gameId]
  return k ? BANK[k].decks : []
}

function shuffled<T>(list: readonly T[], rand: () => number): T[] {
  const out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function optionCount(s: VoteRoom, ctx: Ctx): number {
  return s.kind === 'likely' ? ctx.names.length : 2
}

function allIn(s: VoteRoom, gone: boolean[]): boolean {
  return s.votes.every((v, seat) => v !== null || gone[seat])
}

function show(s: VoteRoom): VoteRoom {
  return { ...s, shown: true, history: [...s.history, s.votes.map(v => (v === null ? -1 : v))] }
}

export function voteRoom(gameId: string): RoomGame<VoteRoom, VoteSet> {
  const kind = KIND[gameId]
  const bank = BANK[kind]
  return {
    min: kind === 'likely' ? 3 : 2, max: 12, openOk: false,
    settings(raw) {
      const r = obj(raw)
      const adult = r.adult === true
      const ids = bank.decks.filter(d => !d.mature || adult).map(d => d.id)
      const asked = Array.isArray(r.decks) ? r.decks.filter((d): d is string => typeof d === 'string' && ids.includes(d)) : []
      return { decks: asked.length ? Array.from(new Set(asked)) : bank.decks.filter(d => !d.mature).map(d => d.id), adult, count: int(r.count, COUNTS, 10) }
    },
    describe(set) {
      const labels = bank.decks.filter(d => set.decks.includes(d.id)).map(d => d.label)
      return [`${set.count} cards`, labels.join(', ')]
    },
    start(seats, set, ctx) {
      const pool = shuffled(bank.cards.filter(c => set.decks.includes(c.deck) && (set.adult || !bank.decks.find(d => d.id === c.deck)?.mature)), ctx.rand)
      if (!pool.length) throw new RoomError('Pick at least one deck')
      return { kind, cards: pool.slice(0, set.count), i: 0, votes: Array.from({ length: seats }, () => null), shown: false, history: [], done: false }
    },
    act(s, seat, raw, ctx) {
      const a = obj(raw)
      if (s.done) throw new RoomError('The game is over')
      if (a.type === 'vote') {
        if (s.shown) throw new RoomError('Votes are already in')
        const n = optionCount(s, ctx)
        const v = a.choice
        if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v >= n) throw new RoomError('That is not a choice')
        if (s.kind === 'likely' && ctx.gone[v]) throw new RoomError('They left the table')
        const votes = s.votes.slice()
        votes[seat] = v
        const next = { ...s, votes }
        return allIn(next, ctx.gone) ? show(next) : next
      }
      if (a.type === 'reveal') {
        if (s.shown) return s
        if (!s.votes.some(v => v !== null)) throw new RoomError('Nobody has voted yet')
        return show(s)
      }
      if (a.type === 'next') {
        if (!s.shown) throw new RoomError('Reveal the votes first')
        if (s.i + 1 >= s.cards.length) return { ...s, done: true }
        return { ...s, i: s.i + 1, votes: s.votes.map(() => null), shown: false }
      }
      throw new RoomError('Unknown move')
    },
    tick: () => null,
    dueAt: () => null,
    leave(s, seat, ctx) {
      const votes = s.votes.slice()
      votes[seat] = null
      const next = { ...s, votes }
      return !s.shown && !s.done && votes.some(v => v !== null) && allIn(next, ctx.gone) ? show(next) : next
    },
    over: s => s.done,
    view(s, seat, ctx) {
      const card = s.cards[s.i]
      const options = s.kind === 'likely' ? ctx.names : s.kind === 'flags' ? FLAG_OPTIONS : [card.a!, card.b!]
      return {
        kind: s.kind,
        index: s.i,
        total: s.cards.length,
        card: { id: card.id, deck: card.deck, text: card.text ?? null },
        deck: bank.decks.find(d => d.id === card.deck)?.label ?? '',
        mature: !!bank.decks.find(d => d.id === card.deck)?.mature,
        options,
        voted: s.votes.map(v => v !== null),
        mine: seat === null ? null : s.votes[seat],
        shown: s.shown,
        votes: s.shown ? s.votes : null,
        history: s.history,
        cards: s.done ? s.cards.map(c => ({ text: c.text ?? null, a: c.a ?? null, b: c.b ?? null })) : null,
        done: s.done,
      }
    },
  }
}
