// Online Pitty Pat: 2 to 4 phones, each sees only its own hand. A player who
// leaves mid game is taken over by an easy computer player so the table can
// finish. The shared engine checks every pair, draw and throw.

import { botStep, discardCard, drawCard, dropPair, handPairs, nextPittyHand, newPittyHand, pairable, pairUp, pittyNeed, top, type PittyState } from '../games/pittypat.ts'
import { index, int, obj, RoomError, type Ctx, type RoomGame } from './types.ts'

export interface PittyRoom { g: PittyState }
interface PittySet { target: number }

const TARGETS = [1, 3, 5]

function botsPlay(s: PittyRoom, ctx: Ctx): PittyRoom | null {
  let g = s.g
  let moved = false
  for (let i = 0; i < 60 && g.handWinner === null && ctx.gone[g.turn]; i++) {
    g = botStep(g, 'easy', ctx.rand)
    moved = true
  }
  return moved ? { g } : null
}

export const PITTY_ROOM: RoomGame<PittyRoom, PittySet> = {
  min: 2, max: 4, openOk: true,
  settings: raw => ({ target: int(obj(raw).target, TARGETS, 3) }),
  describe: set => [`First to ${set.target} ${set.target === 1 ? 'hand' : 'hands'}`],
  start: (seats, set, ctx) => ({ g: newPittyHand(seats, ctx.rand, { target: set.target, leader: Math.floor(ctx.rand() * seats) }) }),
  act(s, seat, raw, ctx) {
    const a = obj(raw)
    const g = s.g
    if (a.type === 'next') {
      if (g.handWinner === null) throw new RoomError('This hand is still going')
      if (g.champion !== null) throw new RoomError('The game is over')
      const fresh = { g: nextPittyHand(g, ctx.rand) }
      return botsPlay(fresh, ctx) || fresh
    }
    if (g.handWinner !== null) throw new RoomError('This hand is over')
    if (g.turn !== seat) throw new RoomError('Not your turn')
    let next: PittyState
    try {
      if (a.type === 'pair') next = pairUp(g, index(a.card, g.hands[seat].length))
      else if (a.type === 'handpair') next = dropPair(g, index(a.a, g.hands[seat].length), index(a.b, g.hands[seat].length))
      else if (a.type === 'draw') next = drawCard(g, ctx.rand)
      else if (a.type === 'discard') next = discardCard(g, index(a.card, g.hands[seat].length))
      else throw new RoomError('Unknown move')
    } catch (e) {
      if (e instanceof RoomError) throw e
      throw new RoomError(pittyNeed(g) === 'pair' ? 'You have a pair. Lay it down first.' : 'You cannot do that right now')
    }
    return botsPlay({ g: next }, ctx) || { g: next }
  },
  tick: (s, ctx) => botsPlay(s, ctx),
  dueAt: () => null,
  leave: (s, _seat, ctx) => botsPlay(s, ctx) || s,
  over: s => s.g.champion !== null,
  view(s, seat) {
    const g = s.g
    const mine = seat !== null && seat >= 0 && seat < g.players
    const last = g.last && g.last.kind === 'draw' && g.last.seat !== seat ? { ...g.last, card: null } : g.last
    return {
      players: g.players,
      hand: mine ? g.hands[seat] : [],
      counts: g.hands.map(h => h.length),
      pairs: g.pairs,
      top: top(g),
      stock: g.stock.length,
      turn: g.turn,
      need: pittyNeed(g),
      pairable: mine && g.turn === seat ? pairable(g, seat) : [],
      handPairs: mine && g.turn === seat && g.handWinner === null ? handPairs(g.hands[seat]) : [],
      drawn: mine && g.turn === seat ? g.drawn : null,
      last,
      handWinner: g.handWinner,
      wins: g.wins,
      target: g.target,
      champion: g.champion,
    }
  },
}
