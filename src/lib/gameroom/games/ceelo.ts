// Cee-Lo: three dice, everybody rolls, best hand takes the round.
// Points only, never money.
//
// Hands, best to worst
//   4 5 6            automatic win
//   trips            6 6 6 down to 1 1 1
//   point            a pair plus one die; the odd die is the point (6 high)
//   1 2 3            automatic loss
// Anything else scores nothing and the shooter rolls again.
// Ties for the best hand roll off until one player is left. Win rounds to
// win the game: first to the target takes it.

export type CeeloKind = 'win' | 'trips' | 'point' | 'loss' | 'none'

export interface CeeloHand {
  kind: CeeloKind
  /** Higher beats lower. 'none' is -1 (not a hand). */
  rank: number
  label: string
  dice: number[]
}

export function readCeelo(dice: number[]): CeeloHand {
  const d = dice.slice().sort((a, b) => a - b)
  const [a, b, c] = d
  if (a === 4 && b === 5 && c === 6) return { kind: 'win', rank: 30, label: '4 5 6. Automatic win', dice }
  if (a === 1 && b === 2 && c === 3) return { kind: 'loss', rank: 0, label: '1 2 3. Automatic loss', dice }
  if (a === b && b === c) return { kind: 'trips', rank: 20 + a, label: `Trip ${a}s`, dice }
  if (a === b) return { kind: 'point', rank: 10 + c, label: `Point of ${c}`, dice }
  if (b === c) return { kind: 'point', rank: 10 + a, label: `Point of ${a}`, dice }
  return { kind: 'none', rank: -1, label: 'Nothing. Roll again', dice }
}

export interface CeeloState {
  players: number
  wins: number[]
  target: number
  round: number
  /** Seats rolling this round (or this roll off), in order. */
  order: number[]
  /** Index into order of who rolls next. */
  at: number
  /** Each seat's hand this round, null until they land one. */
  hands: (CeeloHand | null)[]
  /** The last roll, scoring or not. */
  last: { seat: number; hand: CeeloHand } | null
  rolloff: boolean
  roundWinner: number | null
  champion: number | null
}

const rotate = (players: number, start: number) => Array.from({ length: players }, (_, i) => (start + i) % players)

export function newCeelo(players: number, target = 3): CeeloState {
  if (players < 2 || players > 8) throw new Error('Cee-Lo takes 2 to 8 players')
  return { players, wins: Array(players).fill(0), target, round: 1, order: rotate(players, 0), at: 0, hands: Array(players).fill(null), last: null, rolloff: false, roundWinner: null, champion: null }
}

/** Whose roll it is, or null when the round is over. */
export const shooter = (s: CeeloState): number | null => (s.roundWinner === null ? s.order[s.at] : null)

export const rollThree = (rand: () => number) => [0, 0, 0].map(() => 1 + Math.floor(rand() * 6))

/** The shooter rolls the given dice. */
export function ceeloRoll(s: CeeloState, dice: number[]): CeeloState {
  const seat = shooter(s)
  if (seat === null || s.champion !== null) return s
  const hand = readCeelo(dice)
  if (hand.kind === 'none') return { ...s, last: { seat, hand } }
  const hands = s.hands.slice()
  hands[seat] = hand
  const next = { ...s, hands, last: { seat, hand }, at: s.at + 1 }
  return next.at < next.order.length ? next : settle(next)
}

function settle(s: CeeloState): CeeloState {
  const best = Math.max(...s.order.map(p => s.hands[p]!.rank))
  const top = s.order.filter(p => s.hands[p]!.rank === best)
  if (top.length > 1) {
    const hands = s.hands.slice()
    for (const p of top) hands[p] = null
    return { ...s, order: top, at: 0, hands, rolloff: true }
  }
  const w = top[0]
  const wins = s.wins.slice()
  wins[w]++
  return { ...s, wins, roundWinner: w, champion: wins[w] >= s.target ? w : null }
}

export function nextCeeloRound(s: CeeloState): CeeloState {
  if (s.roundWinner === null || s.champion !== null) return s
  return { ...s, round: s.round + 1, order: rotate(s.players, s.round % s.players), at: 0, hands: Array(s.players).fill(null), last: null, rolloff: false, roundWinner: null }
}
