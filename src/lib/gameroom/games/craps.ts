// Craps, solo at the table with a stack of points. Points only, never money.
//
// Put points on the Pass Line or Don't Pass, then roll two dice.
// Come out roll
//   Pass:       7 or 11 wins, 2 3 or 12 loses, anything else sets the point
//   Don't Pass: 2 or 3 wins, 12 pushes, 7 or 11 loses, anything else sets the point
// With a point on
//   Pass:       the point again wins, a 7 loses
//   Don't Pass: a 7 wins, the point again loses
// Wins pay even money. Run the stack to zero and the session is over.

export type CrapsSide = 'pass' | 'dont'
export type CrapsOutcome = 'win' | 'lose' | 'push'

export interface CrapsState {
  stack: number
  /** Points riding on the current bet (already taken off the stack). */
  bet: number
  side: CrapsSide | null
  point: number | null
  dice: [number, number] | null
  /** What the last roll did. */
  result: { outcome: CrapsOutcome | 'point' | 'roll'; text: string; amount: number } | null
  rolls: number
  best: number
  wins: number
  losses: number
}

export const CRAPS_START = 1000
export const CRAPS_BETS = [10, 25, 50, 100] as const

export function newCraps(stack = CRAPS_START): CrapsState {
  return { stack, bet: 0, side: null, point: null, dice: null, result: null, rolls: 0, best: stack, wins: 0, losses: 0 }
}

export const broke = (s: CrapsState) => s.stack <= 0 && s.bet === 0

/** Put points down before the come out roll. */
export function placeBet(s: CrapsState, side: CrapsSide, amount: number): CrapsState | null {
  if (s.bet || s.point !== null) return null
  if (!Number.isInteger(amount) || amount <= 0 || amount > s.stack) return null
  return { ...s, side, bet: amount, stack: s.stack - amount, result: null }
}

function resolve(s: CrapsState, dice: [number, number], outcome: CrapsOutcome, text: string): CrapsState {
  const back = outcome === 'win' ? s.bet * 2 : outcome === 'push' ? s.bet : 0
  const stack = s.stack + back
  return {
    ...s, dice, stack, bet: 0, side: null, point: null, rolls: s.rolls + 1, best: Math.max(s.best, stack),
    wins: s.wins + (outcome === 'win' ? 1 : 0), losses: s.losses + (outcome === 'lose' ? 1 : 0),
    result: { outcome, text, amount: outcome === 'win' ? s.bet : outcome === 'lose' ? -s.bet : 0 },
  }
}

export function crapsRoll(s: CrapsState, dice: [number, number]): CrapsState {
  if (!s.bet || !s.side) return s
  const n = dice[0] + dice[1]
  const pass = s.side === 'pass'
  if (s.point === null) {
    if (n === 7 || n === 11) return resolve(s, dice, pass ? 'win' : 'lose', `${n} on the come out. ${pass ? 'Winner' : 'Don’t Pass loses'}`)
    if (n === 2 || n === 3) return resolve(s, dice, pass ? 'lose' : 'win', `Craps, ${n}. ${pass ? 'Pass Line loses' : 'Don’t Pass wins'}`)
    if (n === 12) return resolve(s, dice, pass ? 'lose' : 'push', pass ? 'Craps, 12. Pass Line loses' : 'Craps, 12. Don’t Pass pushes')
    return { ...s, dice, point: n, rolls: s.rolls + 1, result: { outcome: 'point', text: `The point is ${n}`, amount: 0 } }
  }
  if (n === s.point) return resolve(s, dice, pass ? 'win' : 'lose', `${n}, the point. ${pass ? 'Winner' : 'Don’t Pass loses'}`)
  if (n === 7) return resolve(s, dice, pass ? 'lose' : 'win', `Seven out. ${pass ? 'Pass Line loses' : 'Don’t Pass wins'}`)
  return { ...s, dice, rolls: s.rolls + 1, result: { outcome: 'roll', text: `${n}. Still looking for ${s.point}`, amount: 0 } }
}

export const rollTwo = (rand: () => number): [number, number] => [1 + Math.floor(rand() * 6), 1 + Math.floor(rand() * 6)]
