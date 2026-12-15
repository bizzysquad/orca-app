// Text checks for anything a guest types: nicknames, reviews, suggestions.
// Pure functions (no imports) so the browser, the API and the tests share them.

// Strong profanity and slurs only. Everyday words people use in a club are
// fine; the goal is keeping public nicknames and leaderboards clean.
const BLOCKED = [
  'fuck', 'fuk', 'shit', 'bitch', 'cunt', 'pussy', 'dick', 'cock', 'whore', 'slut', 'hoe',
  'nigger', 'nigga', 'faggot', 'fag', 'retard', 'tranny', 'chink', 'spic', 'kike', 'wetback',
  'rape', 'rapist', 'nazi', 'hitler', 'kys', 'killyourself', 'porn', 'cum', 'jizz', 'penis', 'vagina',
]

// Words that only count when they stand alone, so "Hoey", "Scumbag Steve" or
// "Dickens" or "Grape" style names are not caught by a short fragment.
const WHOLE_WORD_ONLY = new Set(['hoe', 'fag', 'cum', 'kys', 'dick', 'cock', 'spic', 'rape'])

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '!': 'i', '3': 'e', '4': 'a', '@': 'a', '5': 's', '$': 's', '7': 't', '8': 'b', '9': 'g' }

function squash(text: string): string {
  return text.toLowerCase().replace(/[0-9!@$]/g, c => LEET[c] || c)
}

/** True when the text contains a blocked word (also catches l33t spellings and s.p.a.c.e.d letters). */
export function hasBlockedWord(text: string): boolean {
  const lowered = squash(text)
  const words = lowered.split(/[^a-z]+/).filter(Boolean)
  const joined = lowered.replace(/[^a-z]/g, '')
  for (const bad of BLOCKED) {
    if (WHOLE_WORD_ONLY.has(bad)) {
      if (words.includes(bad) || words.includes(bad + 's')) return true
    } else if (joined.includes(bad)) {
      return true
    }
  }
  return false
}

export const NICK_MAX = 16

/** Returns a cleaned nickname, or an error message a guest can act on. */
export function checkNickname(raw: unknown): { ok: true; nick: string } | { ok: false; error: string } {
  const nick = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (!nick) return { ok: false, error: 'Pick a nickname' }
  if (nick.length > NICK_MAX) return { ok: false, error: `Keep it to ${NICK_MAX} characters` }
  // Letters (including accented Latin), digits and a few separators.
  if (!/^[A-Za-z0-9À-ɏ ._'&]+$/.test(nick)) return { ok: false, error: 'Letters, numbers and spaces only' }
  if (hasBlockedWord(nick)) return { ok: false, error: 'Try a different nickname' }
  return { ok: true, nick }
}

/** Hints for the moderator. They never block a submission on their own. */
export function moderationFlags(text: string): string[] {
  const flags: string[] = []
  if (/https?:\/\/|www\.|(?<![@\w.-])[a-z0-9-]+\.(com|net|org|io|co|ru|xyz|info|biz)\b/i.test(text)) flags.push('link')
  if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text)) flags.push('email')
  if (/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/.test(text)) flags.push('phone')
  if (hasBlockedWord(text)) flags.push('language')
  return flags
}

/** Likely spam: lots of links, or the same character mashed. Saved but marked spam. */
export function looksLikeSpam(text: string): boolean {
  const links = (text.match(/https?:\/\/|www\./gi) || []).length
  return links >= 2 || /(.)\1{14,}/.test(text)
}
