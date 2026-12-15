// Timed quiz engine for Culture Check and Cap or Facts. Pure, so the same
// rules can score live venue rounds on the server later.
//
// Scoring: a right answer is 100 points plus up to 50 for speed, plus a
// streak bonus of 10 per answer in a row (capped at 50). Wrong or out of time
// scores 0 and resets the streak. Points are just for fun.

import { CAP_FACTS } from './content/capfacts.ts'
import { TRIVIA } from './content/trivia.ts'

export interface QuizItem {
  id: string
  cat: string
  prompt: string
  choices: string[]
  answer: number
  why?: string
}

export interface QuizAnswer { choice: number | null; correct: boolean; points: number }

export interface QuizState {
  items: QuizItem[]
  index: number
  players: string[]
  scores: number[]
  streaks: number[]
  correct: number[]
  /** Answer to the current item, once given (or timed out). */
  answered: QuizAnswer | null
  done: boolean
}

export const BASE_POINTS = 100
export const SPEED_POINTS = 50
export const STREAK_STEP = 10
export const STREAK_CAP = 50

export function shuffle<T>(list: T[], rand: () => number): T[] {
  const out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Culture Check items for the chosen categories, with choices shuffled. */
export function triviaItems(cats: string[], count: number, rand: () => number): QuizItem[] {
  const pool = TRIVIA.filter(q => cats.includes(q.cat))
  return shuffle(pool, rand).slice(0, count).map(q => {
    const order = shuffle(q.choices.map((_, i) => i), rand)
    return { id: q.id, cat: q.cat, prompt: q.q, choices: order.map(i => q.choices[i]), answer: order.indexOf(q.a) }
  })
}

export const CAP = 0
export const FACTS = 1

/** Cap or Facts items. Choice 0 is Cap, 1 is Facts, always in that order. */
export function capFactsItems(count: number, rand: () => number): QuizItem[] {
  return shuffle(CAP_FACTS, rand).slice(0, count).map(x => ({
    id: x.id, cat: 'capfacts', prompt: x.s, choices: ['Cap', 'Facts'], answer: x.fact ? FACTS : CAP, why: x.why,
  }))
}

export function createQuiz(items: QuizItem[], players: string[]): QuizState {
  if (!items.length) throw new Error('No questions')
  const n = Math.max(1, players.length)
  return {
    items, index: 0, players: players.length ? players : ['You'],
    scores: Array(n).fill(0), streaks: Array(n).fill(0), correct: Array(n).fill(0),
    answered: null, done: false,
  }
}

/** Whose question it is: players take turns, one question each. */
export function turnOf(s: QuizState): number {
  return s.index % s.players.length
}

export function pointsFor(correct: boolean, msLeft: number, totalMs: number, streakBefore: number): number {
  if (!correct) return 0
  const speed = totalMs > 0 ? Math.round(SPEED_POINTS * Math.min(1, Math.max(0, msLeft / totalMs))) : 0
  return BASE_POINTS + speed + Math.min(STREAK_CAP, streakBefore * STREAK_STEP)
}

/** Answer the current item. `choice` null means time ran out. Ignored once answered. */
export function answer(s: QuizState, choice: number | null, msLeft: number, totalMs: number): QuizState {
  if (s.done || s.answered) return s
  const item = s.items[s.index]
  const p = turnOf(s)
  const correct = choice !== null && choice === item.answer
  const points = pointsFor(correct, msLeft, totalMs, s.streaks[p])
  const scores = s.scores.slice()
  const streaks = s.streaks.slice()
  const right = s.correct.slice()
  scores[p] += points
  streaks[p] = correct ? streaks[p] + 1 : 0
  if (correct) right[p] += 1
  return { ...s, scores, streaks, correct: right, answered: { choice, correct, points } }
}

/** Move on after an answer. The last item ends the game. */
export function next(s: QuizState): QuizState {
  if (s.done || !s.answered) return s
  if (s.index + 1 >= s.items.length) return { ...s, answered: null, done: true }
  return { ...s, index: s.index + 1, answered: null }
}

/** Final standings, best first. Ties share a place. */
export function standings(s: QuizState): { name: string; score: number; correct: number; place: number }[] {
  const rows = s.players.map((name, i) => ({ name, score: s.scores[i], correct: s.correct[i] }))
    .sort((a, b) => b.score - a.score)
  return rows.map(r => ({ ...r, place: rows.findIndex(x => x.score === r.score) + 1 }))
}
