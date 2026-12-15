// Word Rush answer checking. Forgiving on case, spaces, punctuation and plurals
// so "Collard greens", "collards" and "COLLARD GREENS" all count once.

import type { RushCategory } from './content/wordrush.ts'

export function keyOf(word: string): string {
  let k = word.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '')
  if (k.length > 4 && k.endsWith('ies')) k = k.slice(0, -3) + 'y'
  else if (k.length > 4 && /(ch|sh|x|ss)es$/.test(k)) k = k.slice(0, -2)
  else if (k.length > 3 && k.endsWith('s') && !k.endsWith('ss')) k = k.slice(0, -1)
  return k
}

export interface RushBoard {
  /** answer key → canonical answer (the first spelling). */
  index: Map<string, string>
}

export function boardFor(cat: RushCategory): RushBoard {
  const index = new Map<string, string>()
  for (const entry of cat.answers) {
    const spellings = entry.split('|').map(s => s.trim()).filter(Boolean)
    for (const s of spellings) index.set(keyOf(s), spellings[0])
  }
  return { index }
}

export type Guess = { text: string; status: 'hit' | 'repeat' | 'miss'; answer?: string }

/** Check one typed answer against the board and what is already found. */
export function check(board: RushBoard, found: string[], text: string): Guess {
  const answer = board.index.get(keyOf(text))
  if (!answer) return { text, status: 'miss' }
  if (found.includes(answer)) return { text, status: 'repeat', answer }
  return { text, status: 'hit', answer }
}

export const RUSH_SECONDS = 60
