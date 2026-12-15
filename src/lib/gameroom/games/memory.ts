// Memory Mix: flip two cards, keep matching pairs, beat the clock. Pure state,
// so the screen just renders it.

export type MemoryLevel = 'easy' | 'medium' | 'hard'

export const MEMORY_LEVELS: Record<MemoryLevel, { pairs: number; cols: number; seconds: number }> = {
  easy: { pairs: 6, cols: 3, seconds: 60 },
  medium: { pairs: 8, cols: 4, seconds: 75 },
  hard: { pairs: 12, cols: 4, seconds: 100 },
}

/** Faces available for cards (icon names the screen knows how to draw). */
export const MEMORY_FACES = ['headphones', 'disc', 'mic', 'music', 'crown', 'star', 'heart', 'spade', 'dice', 'gamepad', 'zap', 'flame', 'gem', 'moon'] as const
export type Face = (typeof MEMORY_FACES)[number]

export interface MemoryState {
  cards: Face[]
  matched: boolean[]
  /** Indexes face up and not yet matched (0, 1 or 2). */
  up: number[]
  moves: number
}

export function deal(level: MemoryLevel, rand: () => number): MemoryState {
  const { pairs } = MEMORY_LEVELS[level]
  const faces = shuffled([...MEMORY_FACES], rand).slice(0, pairs)
  const cards = shuffled([...faces, ...faces], rand)
  return { cards, matched: cards.map(() => false), up: [], moves: 0 }
}

function shuffled<T>(arr: T[], rand: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/** Flip a card. Two face up cards that do not match stay up until hide(). */
export function flip(s: MemoryState, i: number): MemoryState {
  if (i < 0 || i >= s.cards.length || s.matched[i] || s.up.includes(i) || s.up.length >= 2) return s
  const up = [...s.up, i]
  if (up.length < 2) return { ...s, up }
  const [a, b] = up
  if (s.cards[a] === s.cards[b]) {
    const matched = s.matched.slice()
    matched[a] = matched[b] = true
    return { ...s, matched, up: [], moves: s.moves + 1 }
  }
  return { ...s, up, moves: s.moves + 1 }
}

/** Turn a missed pair back over. */
export function hide(s: MemoryState): MemoryState {
  return s.up.length === 2 ? { ...s, up: [] } : s
}

export const solved = (s: MemoryState) => s.matched.every(Boolean)
