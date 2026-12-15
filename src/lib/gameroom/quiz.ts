// Timed quiz engine for the GameRoom trivia games and Cap or Facts. Pure, so
// the same rules can score server checked rounds later.
//
// Scoring: a right answer is 100 points, plus up to 50 for speed (for Who Am
// I, for guessing with fewer clues showing), plus a streak bonus of 10 per
// answer in a row (capped at 50), plus a difficulty bonus (medium 10, hard 25).
// Wrong or out of time scores 0 and resets the streak. Points are just for fun.
//
// Modes:
//   classic  a set number of questions, players take turns
//   sudden   one miss and you are out; last one standing wins (solo: go until you miss)
//   blitz    each player gets one timed run (the UI owns the clock); answer as many as you can

import { CAP_FACTS } from './content/capfacts.ts'
import { TRIVIA, type Difficulty, type TriviaKind } from './content/trivia.ts'

export type QuizMode = 'classic' | 'sudden' | 'blitz'
export type Lifeline = 'fifty' | 'skip' | 'time'
export type DiffPick = Difficulty | 'mixed'

export interface QuizItem {
  id: string
  cat: string
  kind: TriviaKind
  prompt: string
  choices: string[]
  answer: number
  diff?: Difficulty
  clues?: string[]
  why?: string
  era?: string
}

export interface QuizAnswer { choice: number | null; correct: boolean; points: number }

export interface QuizState {
  mode: QuizMode
  items: QuizItem[]
  /** Spare questions, used by Skip. */
  reserve: QuizItem[]
  index: number
  players: string[]
  /** Whose question it is. */
  turn: number
  scores: number[]
  streaks: number[]
  best: number[]
  correct: number[]
  /** Questions each player has answered. */
  asked: number[]
  /** Sudden death: still in. */
  alive: boolean[]
  /** Sudden death: the question number a player went out on (higher ranks better). */
  outAt: number[]
  /** Lifelines each player still has. */
  lifelines: Record<Lifeline, boolean>[]
  /** Choices removed by 50/50 on the current question. */
  hidden: number[]
  answered: QuizAnswer | null
  done: boolean
}

export const BASE_POINTS = 100
export const SPEED_POINTS = 50
export const STREAK_STEP = 10
export const STREAK_CAP = 50
export const DIFF_BONUS: Record<Difficulty, number> = { e: 0, m: 10, h: 25 }
export const LIFELINES: Lifeline[] = ['fifty', 'skip', 'time']
export const EXTRA_SECONDS = 10

export function shuffle<T>(list: T[], rand: () => number): T[] {
  const out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * Trivia questions for the chosen categories, best fits first: questions at
 * the chosen difficulty before the rest, and ones this phone has not seen
 * before ones it has. Choices are shuffled, except Before or After.
 */
export function triviaItems(cats: string[], count: number, rand: () => number, opts: { diff?: DiffPick; seen?: string[] } = {}): QuizItem[] {
  const seen = new Set(opts.seen || [])
  const diff = opts.diff || 'mixed'
  const rank = (q: (typeof TRIVIA)[number]) => (diff !== 'mixed' && q.diff !== diff ? 2 : 0) + (seen.has(q.id) ? 1 : 0)
  const pool = shuffle(TRIVIA.filter(q => cats.includes(q.cat)), rand)
  // Stable sort keeps the shuffle inside each rank.
  const picked = pool.map((q, i) => ({ q, i, r: rank(q) })).sort((a, b) => a.r - b.r || a.i - b.i).slice(0, count).map(x => x.q)
  // Mix the categories back up so ranks don't clump.
  return shuffle(picked, rand).map(q => {
    const order = q.kind === 'pair' ? q.choices.map((_, i) => i) : shuffle(q.choices.map((_, i) => i), rand)
    return {
      id: q.id, cat: q.cat, kind: q.kind, prompt: q.q, choices: order.map(i => q.choices[i]), answer: order.indexOf(q.a),
      diff: q.diff, clues: q.clues, why: q.why, era: q.era,
    }
  })
}

export const CAP = 0
export const FACTS = 1

/** Cap or Facts items. Choice 0 is Cap, 1 is Facts, always in that order. */
export function capFactsItems(count: number, rand: () => number, opts: { seen?: string[] } = {}): QuizItem[] {
  const seen = new Set(opts.seen || [])
  const pool = shuffle(CAP_FACTS, rand)
  const ordered = [...pool.filter(x => !seen.has(x.id)), ...pool.filter(x => seen.has(x.id))]
  return ordered.slice(0, count).map(x => ({
    id: x.id, cat: 'capfacts', kind: 'pair' as const, prompt: x.s, choices: ['Cap', 'Facts'], answer: x.fact ? FACTS : CAP, why: x.why,
  }))
}

/**
 * Start a quiz. `items` are played in order; `reserve` feeds Skip (and, in
 * sudden death and blitz, simply keeps the game going).
 */
export function createQuiz(items: QuizItem[], players: string[], opts: { mode?: QuizMode; reserve?: QuizItem[] } = {}): QuizState {
  if (!items.length) throw new Error('No questions')
  const list = players.length ? players : ['You']
  const n = list.length
  const mode = opts.mode || 'classic'
  return {
    mode, items, reserve: opts.reserve || [], index: 0, players: list, turn: 0,
    scores: Array(n).fill(0), streaks: Array(n).fill(0), best: Array(n).fill(0), correct: Array(n).fill(0), asked: Array(n).fill(0),
    alive: Array(n).fill(true), outAt: Array(n).fill(Infinity),
    lifelines: list.map(() => ({ fifty: mode !== 'blitz', skip: mode !== 'blitz', time: mode !== 'blitz' })),
    hidden: [], answered: null, done: false,
  }
}

/** Whose question it is. */
export function turnOf(s: QuizState): number {
  return s.turn
}

/**
 * Points for one answer. `speed` is 0..1: time left for a timed question,
 * or for Who Am I the share of clues still hidden.
 */
export function pointsFor(correct: boolean, msLeft: number, totalMs: number, streakBefore: number, diff?: Difficulty): number {
  if (!correct) return 0
  const speed = totalMs > 0 ? Math.round(SPEED_POINTS * Math.min(1, Math.max(0, msLeft / totalMs))) : 0
  return BASE_POINTS + speed + Math.min(STREAK_CAP, streakBefore * STREAK_STEP) + (diff ? DIFF_BONUS[diff] : 0)
}

/** Who Am I speed: guessing on the first clue is full marks, on the last clue none. */
export function clueSpeed(shown: number, total: number): [number, number] {
  if (total <= 1) return [0, 1]
  return [Math.max(0, total - Math.max(1, shown)), total - 1]
}

/**
 * Answer the current item. `choice` null means time ran out. Ignored once
 * answered. In blitz there is no per question clock, so pass 0 and 0.
 */
export function answer(s: QuizState, choice: number | null, msLeft: number, totalMs: number): QuizState {
  if (s.done || s.answered) return s
  const item = s.items[s.index]
  const p = s.turn
  const correct = choice !== null && choice === item.answer
  const points = pointsFor(correct, msLeft, totalMs, s.streaks[p], item.diff)
  const scores = s.scores.slice()
  const streaks = s.streaks.slice()
  const best = s.best.slice()
  const right = s.correct.slice()
  const asked = s.asked.slice()
  scores[p] += points
  streaks[p] = correct ? streaks[p] + 1 : 0
  best[p] = Math.max(best[p], streaks[p])
  asked[p] += 1
  if (correct) right[p] += 1
  return { ...s, scores, streaks, best, correct: right, asked, answered: { choice, correct, points } }
}

/** The next player still in, after `from`. */
function nextAlive(alive: boolean[], from: number): number {
  for (let k = 1; k <= alive.length; k++) {
    const i = (from + k) % alive.length
    if (alive[i]) return i
  }
  return from
}

/** Pull the next question: from the list, else from the reserve. */
function advanceItem(s: QuizState): QuizState | null {
  if (s.index + 1 < s.items.length) return { ...s, index: s.index + 1 }
  if (s.mode !== 'classic' && s.reserve.length) {
    return { ...s, items: [...s.items, s.reserve[0]], reserve: s.reserve.slice(1), index: s.index + 1 }
  }
  return null
}

/** Move on after an answer. */
export function next(s: QuizState): QuizState {
  if (s.done || !s.answered) return s
  const base = { ...s, answered: null, hidden: [] as number[] }

  if (s.mode === 'sudden') {
    const alive = s.alive.slice()
    const outAt = s.outAt.slice()
    if (!s.answered.correct) { alive[s.turn] = false; outAt[s.turn] = s.index }
    const left = alive.filter(Boolean).length
    const over = s.players.length === 1 ? left === 0 : left <= 1
    const moved = over ? null : advanceItem(base)
    if (!moved) return { ...base, alive, outAt, done: true }
    return { ...moved, alive, outAt, turn: nextAlive(alive, s.turn) }
  }

  if (s.mode === 'blitz') {
    // Same player keeps going until their run ends (see endRun).
    const moved = advanceItem(base)
    return moved || { ...base, done: true }
  }

  const moved = s.index + 1 < s.items.length ? { ...base, index: s.index + 1 } : null
  if (!moved) return { ...base, done: true }
  return { ...moved, turn: (s.turn + 1) % s.players.length }
}

/** Blitz: the current player's clock ran out. Hands over, or ends the game. */
export function endRun(s: QuizState): QuizState {
  if (s.done || s.mode !== 'blitz') return s
  // An unanswered question goes back in the pile for the next runner.
  const after = s.answered ? next(s) : s
  if (after.done || s.turn + 1 >= s.players.length) return { ...after, answered: null, hidden: [], done: true }
  return { ...after, answered: null, hidden: [], turn: s.turn + 1 }
}

/** Whether the current player can use a lifeline right now. */
export function canUse(s: QuizState, kind: Lifeline): boolean {
  if (s.done || s.answered || !s.lifelines[s.turn]?.[kind]) return false
  const item = s.items[s.index]
  if (kind === 'fifty') return item.choices.length >= 4 && s.hidden.length === 0
  if (kind === 'skip') return s.reserve.length > 0
  return true
}

/**
 * Use a lifeline. 50/50 hides two wrong choices, Skip swaps in a spare
 * question (no score change), Extra time is marked used and the UI adds
 * EXTRA_SECONDS to the clock.
 */
export function applyLifeline(s: QuizState, kind: Lifeline, rand: () => number): QuizState {
  if (!canUse(s, kind)) return s
  const lifelines = s.lifelines.map((l, i) => (i === s.turn ? { ...l, [kind]: false } : l))
  const item = s.items[s.index]
  if (kind === 'fifty') {
    const wrong = shuffle(item.choices.map((_, i) => i).filter(i => i !== item.answer), rand)
    return { ...s, lifelines, hidden: wrong.slice(0, item.choices.length - 2) }
  }
  if (kind === 'skip') {
    const items = s.items.slice()
    items[s.index] = s.reserve[0]
    return { ...s, lifelines, items, reserve: s.reserve.slice(1), hidden: [] }
  }
  return { ...s, lifelines }
}

/** Final standings, best first. Ties share a place. Sudden death ranks by how long you lasted. */
export function standings(s: QuizState): { name: string; score: number; correct: number; best: number; place: number }[] {
  const sudden = s.mode === 'sudden'
  const rows = s.players.map((name, i) => ({ name, score: s.scores[i], correct: s.correct[i], best: s.best[i] ?? 0, out: s.outAt[i] ?? Infinity }))
  const cmp = (a: (typeof rows)[number], b: (typeof rows)[number]) => (sudden && a.out !== b.out ? (b.out > a.out ? 1 : -1) : 0) || b.score - a.score
  rows.sort(cmp)
  return rows.map(r => ({ name: r.name, score: r.score, correct: r.correct, best: r.best, place: rows.findIndex(x => cmp(x, r) === 0) + 1 }))
}
