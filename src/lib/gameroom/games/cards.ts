// A standard 52 card deck shared by the GameRoom card games (not Spades,
// which has its own engine under /spades). Pure data, no React.

export type Suit = 's' | 'h' | 'd' | 'c'
/** 1 is the ace, 11 jack, 12 queen, 13 king. */
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13
export interface Card { rank: Rank; suit: Suit }

export const SUITS: Suit[] = ['s', 'h', 'd', 'c']
export const RANKS: Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]

export const isRed = (s: Suit) => s === 'h' || s === 'd'
export const rankLabel = (r: Rank) => (r === 1 ? 'A' : r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : String(r))
const RANK_NAME: Record<number, string> = { 1: 'Ace', 11: 'Jack', 12: 'Queen', 13: 'King' }
const SUIT_NAME: Record<Suit, string> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' }
export const cardName = (c: Card) => `${RANK_NAME[c.rank] ?? c.rank} of ${SUIT_NAME[c.suit]}`
export const cardId = (c: Card) => `${c.rank}${c.suit}`

export function newDeck(): Card[] {
  const out: Card[] = []
  for (const suit of SUITS) for (const rank of RANKS) out.push({ rank, suit })
  return out
}

export function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
