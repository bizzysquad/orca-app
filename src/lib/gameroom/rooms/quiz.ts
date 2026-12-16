// Online trivia: every phone gets the same question at the same moment and
// races the same server clock. The answer never leaves the server until the
// reveal. Scoring matches the phone game (speed, streak, difficulty).

import { TRIVIA_CATEGORIES } from '../content/trivia.ts'
import { capFactsItems, pointsFor, triviaItems, type DiffPick, type QuizItem } from '../quiz.ts'
import { index, int, obj, RoomError, type Ctx, type RoomGame } from './types.ts'

export const COUNTDOWN_MS = 3000
export const REVEAL_MS = 5000
const COUNTS = [10, 15, 20]
const DIFFS: DiffPick[] = ['mixed', 'e', 'm', 'h']
const ALL_CATS = TRIVIA_CATEGORIES.map(c => c.id as string)
/** Games that play one fixed trivia category. */
export const FIXED_CAT: Record<string, string> = { 'who-am-i': 'whoami', 'before-or-after': 'beforeafter', 'one-doesnt-belong': 'odd', 'finish-the-phrase': 'phrase' }

export function secondsFor(item: QuizItem, capFacts: boolean): number {
  if (capFacts) return 10
  if (item.kind === 'clues') return 30
  if (item.kind === 'pair') return 12
  return 20
}

interface Pick { choice: number | null; points: number; correct: boolean }

export interface QuizRoom {
  capFacts: boolean
  items: QuizItem[]
  i: number
  phase: 'count' | 'q' | 'reveal' | 'done'
  at: number
  until: number
  picks: (Pick | null)[]
  scores: number[]
  streaks: number[]
  best: number[]
  right: number[]
}

interface QuizSet { cats: string[]; count: number; diff: DiffPick }

function reveal(s: QuizRoom, now: number): QuizRoom {
  const scores = s.scores.slice()
  const streaks = s.streaks.slice()
  const best = s.best.slice()
  const right = s.right.slice()
  s.picks.forEach((p, seat) => {
    if (p?.correct) { scores[seat] += p.points; streaks[seat]++; right[seat]++ } else streaks[seat] = 0
    best[seat] = Math.max(best[seat], streaks[seat])
  })
  return { ...s, phase: 'reveal', at: now, until: now + REVEAL_MS, scores, streaks, best, right }
}

function ask(s: QuizRoom, i: number, at: number): QuizRoom {
  return { ...s, i, phase: 'q', at, until: at + secondsFor(s.items[i], s.capFacts) * 1000, picks: s.picks.map(() => null) }
}

/** Everyone still at the table has answered. */
function allIn(s: QuizRoom, gone: boolean[]): boolean {
  return s.picks.every((p, seat) => p !== null || gone[seat])
}

export function quizRoom(gameId: string): RoomGame<QuizRoom, QuizSet> {
  const capFacts = gameId === 'cap-or-facts'
  const fixed = FIXED_CAT[gameId]
  return {
    min: 1, max: 12, openOk: true,
    settings(raw) {
      const r = obj(raw)
      const cats = Array.isArray(r.cats) ? r.cats.filter((c): c is string => typeof c === 'string' && ALL_CATS.includes(c)) : []
      return {
        cats: fixed ? [fixed] : cats.length ? Array.from(new Set(cats)) : ALL_CATS,
        count: int(r.count, COUNTS, 10),
        diff: DIFFS.includes(r.diff as DiffPick) ? (r.diff as DiffPick) : 'mixed',
      }
    },
    describe(set) {
      const out = [`${set.count} questions`]
      if (!capFacts && !fixed) out.push(set.cats.length === ALL_CATS.length ? 'Every category' : `${set.cats.length} ${set.cats.length === 1 ? 'category' : 'categories'}`)
      if (!capFacts && set.diff !== 'mixed') out.push({ e: 'Easy', m: 'Medium', h: 'Hard' }[set.diff])
      return out
    },
    start(seats, set, ctx) {
      const items = capFacts ? capFactsItems(set.count, ctx.rand) : triviaItems(set.cats, set.count, ctx.rand, { diff: set.diff })
      if (!items.length) throw new RoomError('No questions match those settings')
      const zero = () => Array.from({ length: seats }, () => 0)
      return {
        capFacts, items, i: 0, phase: 'count', at: ctx.now, until: ctx.now + COUNTDOWN_MS,
        picks: Array.from({ length: seats }, () => null), scores: zero(), streaks: zero(), best: zero(), right: zero(),
      }
    },
    act(s, seat, raw, ctx) {
      const a = obj(raw)
      if (a.type !== 'answer') throw new RoomError('Unknown move')
      if (s.phase !== 'q' || ctx.now > s.until) throw new RoomError('Too late for that one')
      if (s.picks[seat]) throw new RoomError('You already answered')
      const item = s.items[s.i]
      const choice = index(a.choice, item.choices.length)
      const correct = choice === item.answer
      const total = s.until - s.at
      const points = pointsFor(correct, Math.max(0, s.until - ctx.now), total, s.streaks[seat], item.diff)
      const picks = s.picks.slice()
      picks[seat] = { choice, correct, points }
      const next = { ...s, picks }
      return allIn(next, ctx.gone) ? reveal(next, ctx.now) : next
    },
    tick(s, ctx) {
      let cur = s
      let changed = false
      for (let n = 0; n < 200 && cur.phase !== 'done' && ctx.now >= cur.until; n++) {
        changed = true
        if (cur.phase === 'count') cur = ask(cur, cur.i, cur.until)
        else if (cur.phase === 'q') cur = reveal(cur, cur.until)
        else cur = cur.i + 1 < cur.items.length ? ask(cur, cur.i + 1, cur.until) : { ...cur, phase: 'done', at: cur.until, until: cur.until }
      }
      // Everyone left answered early (someone dropped out mid question).
      if (cur.phase === 'q' && allIn(cur, ctx.gone) && cur.picks.some(Boolean)) { cur = reveal(cur, ctx.now); changed = true }
      return changed ? cur : null
    },
    dueAt: s => (s.phase === 'done' ? null : s.until),
    leave: (s, _seat, ctx) => (s.phase === 'q' && allIn(s, ctx.gone) && s.picks.some(Boolean) ? reveal(s, ctx.now) : s),
    over: s => s.phase === 'done',
    view(s, seat) {
      const item = s.items[s.i]
      const shown = s.phase === 'reveal' || s.phase === 'done'
      const base = {
        phase: s.phase, at: s.at, until: s.until, index: s.i, total: s.items.length,
        scores: s.scores, streaks: s.streaks, best: s.best, right: s.right,
        answered: s.picks.map(p => p !== null),
      }
      if (s.phase === 'count' || s.phase === 'done') return base
      return {
        ...base,
        item: { cat: item.cat, kind: item.kind, prompt: item.prompt, choices: item.choices, clues: item.clues, diff: item.diff, era: item.era },
        mine: seat !== null ? s.picks[seat] && (shown ? s.picks[seat] : { choice: s.picks[seat]!.choice }) : null,
        answer: shown ? item.answer : null,
        why: shown ? item.why : null,
        picks: shown ? s.picks : null,
      }
    },
  }
}
