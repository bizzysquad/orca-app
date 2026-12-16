// Rules for the social and date night games. Pure functions, no React, so the
// tests (and later the online rooms) use the same logic as the phone.

export type Rand = () => number

export function shuffled<T>(list: readonly T[], rand: Rand): T[] {
  const out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Cards from the chosen vibes, shuffled. */
export function dealFrom<T extends { deck: string }>(all: readonly T[], chosen: readonly string[], rand: Rand): T[] {
  return shuffled(all.filter(c => chosen.includes(c.deck)), rand)
}

export interface Place { index: number; name: string; score: number; place: number }

/** Highest score first; ties share a place (1, 1, 3). */
export function rankBy(names: readonly string[], scores: readonly number[], low = false): Place[] {
  const rows = names.map((name, index) => ({ index, name, score: scores[index] ?? 0, place: 0 }))
  rows.sort((a, b) => (low ? a.score - b.score : b.score - a.score) || a.index - b.index)
  rows.forEach((r, i) => { r.place = i && rows[i - 1].score === r.score ? rows[i - 1].place : i + 1 })
  return rows
}

/** Everyone holding the top score (or the bottom one). */
export function leaders(scores: readonly number[], low = false): number[] {
  if (!scores.length) return []
  const best = low ? Math.min(...scores) : Math.max(...scores)
  return scores.flatMap((s, i) => (s === best ? [i] : []))
}

// ─── Never Have I Ever ──────────────────────────────────────────────────────

/** Everyone who has done it loses a life (never below zero). */
export function loseLives(lives: readonly number[], did: readonly boolean[]): number[] {
  return lives.map((n, i) => (did[i] && n > 0 ? n - 1 : n))
}

export function stillIn(lives: readonly number[]): number[] {
  return lives.flatMap((n, i) => (n > 0 ? [i] : []))
}

/** Over when one player (or nobody) is left, or the deck is out. */
export function neverOver(lives: readonly number[], cardsLeft: number): boolean {
  return stillIn(lives).length <= 1 || cardsLeft <= 0
}

// ─── Truth or Dare ──────────────────────────────────────────────────────────

export const TRUTH_POINTS = 1
export const DARE_POINTS = 2

export function truthDarePoints(kind: 'truth' | 'dare', done: boolean): number {
  return done ? (kind === 'dare' ? DARE_POINTS : TRUTH_POINTS) : 0
}

// ─── Votes (Who's Most Likely To) ───────────────────────────────────────────

/** votes[i] = the player voter i picked. Returns a count per player. */
export function tally(votes: readonly number[], players: number): number[] {
  const out = Array.from({ length: players }, () => 0)
  for (const v of votes) if (v >= 0 && v < players) out[v]++
  return out
}

/** Winners of a vote: everyone tied for most votes (none if nobody voted). */
export function voteWinners(counts: readonly number[]): number[] {
  const top = Math.max(0, ...counts)
  return top ? counts.flatMap((c, i) => (c === top ? [i] : [])) : []
}

// ─── Splits (Red Flag or Green Flag, This or That) ──────────────────────────

/** picks[p][card] is 0, 1, or -1 for no pick. Share of cards two players matched on. */
export function agreement(a: readonly number[], b: readonly number[]): number {
  let both = 0
  let same = 0
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] < 0 || b[i] < 0) continue
    both++
    if (a[i] === b[i]) same++
  }
  return both ? Math.round((same / both) * 100) : 0
}

export interface PairScore { a: number; b: number; pct: number }

/** Every pair of players with their agreement, most alike first. */
export function pairings(picks: readonly (readonly number[])[]): PairScore[] {
  const out: PairScore[] = []
  for (let a = 0; a < picks.length; a++) for (let b = a + 1; b < picks.length; b++) out.push({ a, b, pct: agreement(picks[a], picks[b]) })
  return out.sort((x, y) => y.pct - x.pct || x.a - y.a || x.b - y.b)
}

/** How many times each player picked a given side. */
export function sideCounts(picks: readonly (readonly number[])[], side: number): number[] {
  return picks.map(p => p.filter(x => x === side).length)
}

// ─── How Well Do You Know Me / Couples Compatibility ────────────────────────

/** Correct guesses against the real answers. */
export function guessScore(answers: readonly number[], guesses: readonly number[]): number {
  let n = 0
  for (let i = 0; i < answers.length; i++) if (guesses[i] === answers[i]) n++
  return n
}

export function percent(part: number, whole: number): number {
  return whole ? Math.round((part / whole) * 100) : 0
}

/** A line for the couples result. */
export function compatVerdict(pct: number): { title: string; line: string } {
  if (pct >= 90) return { title: 'Soulmates', line: 'Same wavelength, same playlist. Somebody start planning the wedding.' }
  if (pct >= 70) return { title: 'Locked in', line: 'You two are on the same page more often than not.' }
  if (pct >= 50) return { title: 'Good match', line: 'Plenty in common and just enough to argue about.' }
  if (pct >= 30) return { title: 'Opposites attract', line: 'Different picks keep it interesting. Talk through the misses.' }
  return { title: 'Total opposites', line: 'You see the world differently. That is half the fun.' }
}

// ─── Unpopular Opinions ─────────────────────────────────────────────────────

/** The speaker scores one point per person they brought to their side. */
export function takePoints(onSide: number, others: number): number {
  return Math.max(0, Math.min(onSide, others))
}

// ─── Two Truths and a Lie ───────────────────────────────────────────────────

/**
 * After a telling: guessers who caught the lie get a point each, the teller
 * gets a point for every guesser fooled.
 */
export function scoreTelling(scores: { caught: number[]; fooled: number[] }, teller: number, caught: readonly boolean[]): { caught: number[]; fooled: number[] } {
  const c = scores.caught.slice()
  const f = scores.fooled.slice()
  caught.forEach((hit, i) => {
    if (i === teller) return
    if (hit) c[i]++
    else f[teller]++
  })
  return { caught: c, fooled: f }
}

/** Shows the three statements in a fixed random order; returns the order and where the lie landed. */
export function arrange(statements: readonly string[], lie: number, rand: Rand): { order: number[]; lieAt: number } {
  const order = shuffled([0, 1, 2], rand)
  return { order, lieAt: order.indexOf(lie) }
}

// ─── Finish the Story ───────────────────────────────────────────────────────

export const LINE_MAX = 160

/** Who writes turn t: everyone in order, round after round. */
export function writerFor(turn: number, players: number): number {
  return players ? turn % players : 0
}

export function cleanLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, LINE_MAX)
}
