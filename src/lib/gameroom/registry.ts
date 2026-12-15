// The GameRoom game list. Every screen (home, all games, play, stats API)
// reads from here, so adding a game means adding one entry plus its module.
// Names are provisional until trademark availability has been reviewed.

export type GameStatus = 'ready' | 'soon' | 'external'
export type GameMode = 'solo' | 'pass' | 'online'

export interface GameInfo {
  id: string
  name: string
  /** One line for cards. */
  hook: string
  /** Longer line for the play screen. */
  about: string
  status: GameStatus
  /** Which play screen runs it (ready games only). */
  screen?: 'duel'
  /** Where the card goes for games that live elsewhere (Spades). */
  href?: string
  modes: GameMode[]
  players: string
  kind: 'strategy' | 'trivia' | 'social' | 'cards' | 'word' | 'memory'
  /** Card color. Picked so neighbors in the grid never match. */
  accent: string
}

export const GAMES: GameInfo[] = [
  {
    id: 'four-in-a-row', name: 'Four in a Row', hook: 'Drop pieces. Line up four. Talk your talk.',
    about: 'Take turns dropping pieces into the grid. First to line up four across, down or corner to corner takes it.',
    status: 'ready', screen: 'duel', modes: ['solo', 'pass'], players: '1 to 2', kind: 'strategy', accent: '#D4FF3A',
  },
  {
    id: 'tic-tac-throwdown', name: 'Tic Tac Throwdown', hook: 'Three in a row. Quick rounds, long rivalries.',
    about: 'Claim squares one at a time. Three in a row across, down or corner to corner wins the round.',
    status: 'ready', screen: 'duel', modes: ['solo', 'pass'], players: '1 to 2', kind: 'strategy', accent: '#FF5C8A',
  },
  {
    id: 'spades', name: 'Spades', hook: 'The house game. Play the computer, your crew or a tournament.',
    about: 'DJ Maskoff Presents R&B Spades: play against the computer, open a table with friends or join a tournament.',
    status: 'external', href: '/spades', modes: ['solo', 'online'], players: '4', kind: 'cards', accent: '#E0AD4F',
  },
  {
    id: 'culture-check', name: 'Culture Check', hook: 'Hip hop, R&B, sports, movies and more. Prove it.',
    about: 'Timed trivia across music, sports, film, television, Black culture and the decades.',
    status: 'soon', modes: ['solo', 'pass'], players: '1 or more', kind: 'trivia', accent: '#5CC8FF',
  },
  {
    id: 'cap-or-facts', name: 'Cap or Facts', hook: 'True or false, against the clock.',
    about: 'A statement hits the screen. Call it Cap or Facts before time runs out.',
    status: 'soon', modes: ['solo', 'pass'], players: '1 or more', kind: 'trivia', accent: '#FF9F1C',
  },
  {
    id: 'table-talk', name: 'Table Talk', hook: 'Conversation starters for the whole table.',
    about: 'Draw a card, answer the question, pass the phone. Funny, deep and everything between.',
    status: 'soon', modes: ['pass'], players: '2 or more', kind: 'social', accent: '#B18CFF',
  },
  {
    id: 'pick-your-poison', name: 'Pick Your Poison', hook: 'Two choices. Pick one. Defend it.',
    about: 'Two scenarios, one choice. See where the room lands.',
    status: 'soon', modes: ['pass'], players: '2 or more', kind: 'social', accent: '#4CE0B3',
  },
  {
    id: 'hot-seat', name: 'The Hot Seat', hook: 'Answer fast. No dodging.',
    about: 'Random questions on a timer. Pick your categories and keep the mature ones off if you want.',
    status: 'soon', modes: ['pass'], players: '2 or more', kind: 'social', accent: '#FF5A4E',
  },
  {
    id: 'word-rush', name: 'Word Rush', hook: 'Name as many as you can before the buzzer.',
    about: 'Get a category and a timer. Every valid answer scores.',
    status: 'soon', modes: ['solo', 'pass'], players: '1 or more', kind: 'word', accent: '#D4FF3A',
  },
  {
    id: 'memory-mix', name: 'Memory Mix', hook: 'Flip, match, beat the clock.',
    about: 'Find every matching pair before time runs out. Three difficulty levels.',
    status: 'soon', modes: ['solo'], players: '1', kind: 'memory', accent: '#5CC8FF',
  },
]

export function gameById(id: string): GameInfo | undefined {
  return GAMES.find(g => g.id === id)
}

export const MODE_LABEL: Record<GameMode, string> = { solo: 'Solo', pass: 'Pass & Play', online: 'Online' }

/** Every booking call to action goes here (redirects to the DJ site). */
export const BOOKING_URL = '/djmaskoff'

export const SUGGESTION_CATEGORIES = [
  { id: 'game', label: 'Recommend a new game' },
  { id: 'feature', label: 'Suggest a new feature' },
  { id: 'bug', label: 'Report a technical issue' },
  { id: 'venue', label: 'Recommend an event or venue' },
  { id: 'category', label: 'Suggest a music or trivia category' },
  { id: 'general', label: 'General feedback' },
] as const
