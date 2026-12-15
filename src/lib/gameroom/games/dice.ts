// Dice District: a push your luck dice game for the table. Roll six dice, set
// aside scoring dice, then roll the rest or bank. Roll nothing that scores and
// the turn's points are gone. First to the target wins. Points only, never money.
//
// Scoring
//   single 1 = 100, single 5 = 50
//   three of a kind = face x 100 (three 1s = 1000)
//   four, five, six of a kind = double, triple, quadruple the three of a kind
//   1 2 3 4 5 6 straight = 1500, three pairs = 1500

export type Dice = number[]

export interface DiceState {
  players: number
  scores: number[]
  turn: number
  /** Dice on the table from the last roll, not yet kept. */
  roll: Dice
  /** Points set aside this turn. */
  banked: number
  /** Dice still available to roll this turn. */
  left: number
  /** The last roll scored nothing. */
  bust: boolean
  target: number
  winner: number | null
}

export function newGame(players: number, target = 3000): DiceState {
  return { players, scores: Array(players).fill(0), turn: 0, roll: [], banked: 0, left: 6, bust: false, target, winner: null }
}

const counts = (dice: Dice) => {
  const c = [0, 0, 0, 0, 0, 0, 0]
  for (const d of dice) c[d]++
  return c
}

/** Points for a set of dice where every die must count. null if any die is dead weight. */
export function scoreOf(dice: Dice): number | null {
  if (!dice.length) return null
  const c = counts(dice)
  if (dice.length === 6) {
    if (c.slice(1).every(n => n === 1)) return 1500
    if (c.slice(1).filter(n => n === 2).length === 3) return 1500
  }
  let total = 0
  for (let face = 1; face <= 6; face++) {
    let n = c[face]
    if (n >= 3) {
      const base = face === 1 ? 1000 : face * 100
      total += base * (n - 2)
      n = 0
    }
    if (face === 1) total += n * 100
    else if (face === 5) total += n * 50
    else if (n > 0) return null
  }
  return total
}

/** Best points available anywhere in a roll (0 = bust). */
export function bestIn(dice: Dice): number {
  let best = 0
  const n = dice.length
  for (let mask = 1; mask < 1 << n; mask++) {
    const pick = dice.filter((_, i) => mask & (1 << i))
    const s = scoreOf(pick)
    if (s !== null && s > best) best = s
  }
  return best
}

/** The biggest scoring keep in a roll, as indexes. */
export function bestKeep(dice: Dice): number[] {
  let best = 0
  let keep: number[] = []
  const n = dice.length
  for (let mask = 1; mask < 1 << n; mask++) {
    const idx = dice.map((_, i) => i).filter(i => mask & (1 << i))
    const s = scoreOf(idx.map(i => dice[i]))
    if (s !== null && (s > best || (s === best && idx.length < keep.length))) { best = s; keep = idx }
  }
  return keep
}

export function rollDice(s: DiceState, rand: () => number): DiceState {
  if (s.winner !== null || s.roll.length) return s
  const roll = Array.from({ length: s.left }, () => 1 + Math.floor(rand() * 6))
  const bust = bestIn(roll) === 0
  return { ...s, roll, bust }
}

/** Keep some of the rolled dice. Returns null if that keep does not score. */
export function keep(s: DiceState, idx: number[]): DiceState | null {
  if (s.bust || !s.roll.length || !idx.length) return null
  if (new Set(idx).size !== idx.length || idx.some(i => i < 0 || i >= s.roll.length)) return null
  const pts = scoreOf(idx.map(i => s.roll[i]))
  if (pts === null) return null
  let left = s.left - idx.length
  if (left === 0) left = 6 // hot dice: every die scored, roll all six again
  return { ...s, roll: [], banked: s.banked + pts, left }
}

/** End the turn: add the banked points (or lose them on a bust) and pass the dice. */
export function endTurn(s: DiceState): DiceState {
  const scores = s.scores.slice()
  if (!s.bust) scores[s.turn] += s.banked
  const winner = scores[s.turn] >= s.target ? s.turn : null
  return { ...s, scores, turn: winner === null ? (s.turn + 1) % s.players : s.turn, roll: [], banked: 0, left: 6, bust: false, winner }
}

/** Computer player: keep the best dice, bank once the turn is worth it. */
export function botShouldBank(s: DiceState): boolean {
  const need = s.target - s.scores[s.turn]
  if (s.banked >= need) return true
  if (s.left <= 2) return s.banked >= 250
  return s.banked >= 400 + (s.left - 3) * 100
}
