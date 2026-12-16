// The GameRoom game list. Every screen (home, all games, play, stats API)
// reads from here, so adding a game means adding one entry plus its module.
// Names are provisional until trademark availability has been reviewed.

export type GameStatus = 'ready' | 'soon' | 'external'
export type GameMode = 'solo' | 'pass' | 'online'
export type CategoryId = 'cards' | 'arcade' | 'trivia' | 'party' | 'date'

/** Sections of the GameRoom. Multiplayer is its own page built from game modes. */
export const CATEGORIES: { id: CategoryId; label: string; short: string; slug: string; blurb: string }[] = [
  { id: 'cards', label: 'Card Games', short: 'Cards', slug: 'cards', blurb: 'Spades, dominoes, dice and the table games you grew up on.' },
  { id: 'arcade', label: 'Arcade', short: 'Arcade', slug: 'arcade', blurb: 'Quick rounds, high scores and one more try.' },
  { id: 'trivia', label: 'Culture & Trivia', short: 'Trivia', slug: 'trivia', blurb: 'Music, culture, throwbacks. Prove you know.' },
  { id: 'party', label: 'Party Games', short: 'Party', slug: 'party', blurb: 'Pass the phone and get the whole table talking.' },
  { id: 'date', label: 'Date Night', short: 'Date', slug: 'date-night', blurb: 'For two. Laughs, real talk and a little spice.' },
]
export const MULTIPLAYER = { label: 'Multiplayer', short: 'Online', slug: 'multiplayer', blurb: 'Play with friends on their own phones, or share one phone with the table.' }

export interface GameInfo {
  id: string
  name: string
  /** One line for cards. */
  hook: string
  /** Longer line for the play screen. */
  about: string
  status: GameStatus
  /** Which play screen runs it (ready games only). */
  screen?: 'duel' | 'quiz' | 'talk' | 'poison' | 'hotseat' | 'rush' | 'memory' | 'domino' | 'dice' | 'pittypat' | 'solitaire' | 'maze' | 'blocks'
  /** Where the card goes for games that live elsewhere (Spades). */
  href?: string
  modes: GameMode[]
  players: string
  /** Sections this game shows up in. */
  cats: CategoryId[]
  /** Two or three words for tiles. */
  tag: string
  /** Card color. Picked so neighbors in the grid never match. */
  accent: string
}

export const GAMES: GameInfo[] = [
  {
    id: 'four-in-a-row', name: 'Four in a Row', hook: 'Drop pieces. Line up four. Talk your talk.',
    about: 'Take turns dropping pieces into the grid. First to line up four across, down or corner to corner takes it.',
    status: 'ready', screen: 'duel', modes: ['solo', 'pass'], players: '1 to 2', cats: ['arcade'], tag: 'Strategy', accent: '#FF3049',
  },
  {
    id: 'maze-rush', name: 'Maze Rush', hook: 'Grab the notes. Dodge the Static.',
    about: 'You are the record. Spin through a brand new maze every level collecting notes while the Static bots hunt you. Hit a Bass Drop pad to stun them and bust them back to the booth.',
    status: 'ready', screen: 'maze', modes: ['solo'], players: '1', cats: ['arcade'], tag: 'Maze chase', accent: '#F4C05A',
  },
  {
    id: 'block-district', name: 'Block District', hook: 'Stack the buildings. Clear the rows.',
    about: 'Buildings drop onto the lot. Fill a row to clear it, chain clears for combos and catch the Spark blocks that blast a whole column.',
    status: 'ready', screen: 'blocks', modes: ['solo'], players: '1', cats: ['arcade'], tag: 'Stack and clear', accent: '#7C6BFF',
  },
  {
    id: 'tic-tac-throwdown', name: 'Tic Tac Throwdown', hook: 'Three in a row. Quick rounds, long rivalries.',
    about: 'Claim squares one at a time. Three in a row across, down or corner to corner wins the round.',
    status: 'ready', screen: 'duel', modes: ['solo', 'pass'], players: '1 to 2', cats: ['arcade'], tag: 'Quick rounds', accent: '#3FD0FF',
  },
  {
    id: 'spades', name: 'Spades', hook: 'The house game. Play the computer, your crew or a tournament.',
    about: 'DJ Maskoff Presents R&B Spades: play against the computer, open a table with friends or join a tournament.',
    status: 'external', href: '/spades', modes: ['solo', 'online'], players: '4', cats: ['cards'], tag: 'House game', accent: '#F4C05A',
  },
  {
    id: 'pitty-pat', name: 'Pitty Pat', hook: 'Pair the top card. Empty your hand first.',
    about: 'The Southern card table classic. Five cards each: pair the top of the discard pile or draw, then throw a card. First to empty their hand wins. Play the computer or pass the phone.',
    status: 'ready', screen: 'pittypat', modes: ['solo', 'pass'], players: '2 to 4', cats: ['cards'], tag: 'Pair up', accent: '#FF3049',
  },
  {
    id: 'solitaire', name: 'Solitaire', hook: 'Klondike, built for your thumb.',
    about: 'Classic Klondike with draw 1 or draw 3. Tap to move, undo anything, ask for a hint and race your best time.',
    status: 'ready', screen: 'solitaire', modes: ['solo'], players: '1', cats: ['cards'], tag: 'Klondike', accent: '#3EE07F',
  },
  {
    id: 'culture-check', name: 'Trivia Takeover', hook: 'Eleven categories. Streaks, lifelines and sudden death.',
    about: 'Hip hop, R&B, culture, the eras, Black cinema, internet culture and more. Play classic, sudden death or a sixty second blitz.',
    status: 'ready', screen: 'quiz', modes: ['solo', 'pass'], players: '1 to 8', cats: ['trivia'], tag: 'Eleven categories', accent: '#FF8A3D',
  },
  {
    id: 'who-am-i', name: 'Who Am I?', hook: 'Clue by clue. Guess early, score big.',
    about: 'Clues drop one at a time, hardest first. Lock in your guess whenever you know it. The fewer clues you need, the more you score.',
    status: 'ready', screen: 'quiz', modes: ['solo', 'pass'], players: '1 to 8', cats: ['trivia'], tag: 'Progressive clues', accent: '#F4C05A',
  },
  {
    id: 'before-or-after', name: 'Before or After', hook: 'Which came first? Trust your timeline.',
    about: 'Two moments in music, sports, tech and history. Call whether the first one happened before or after the second.',
    status: 'ready', screen: 'quiz', modes: ['solo', 'pass'], players: '1 to 8', cats: ['trivia'], tag: 'Timeline', accent: '#3FD0FF',
  },
  {
    id: 'one-doesnt-belong', name: 'One Doesn\'t Belong', hook: 'Four picks. One imposter.',
    about: 'Four names, places or things. Three have something in common. Find the one that doesn\'t fit.',
    status: 'ready', screen: 'quiz', modes: ['solo', 'pass'], players: '1 to 8', cats: ['trivia', 'party'], tag: 'Spot the odd one', accent: '#3EE07F',
  },
  {
    id: 'finish-the-phrase', name: 'Finish the Phrase', hook: 'The sayings every household knows.',
    about: 'Sayings you heard from your grandmother, your coach and the whole family. Finish them before time runs out.',
    status: 'ready', screen: 'quiz', modes: ['solo', 'pass'], players: '1 to 8', cats: ['trivia', 'party'], tag: 'Sayings', accent: '#FF4FA3',
  },
  {
    id: 'cap-or-facts', name: 'Cap or Facts', hook: 'True or false, against the clock.',
    about: 'A statement hits the screen. Call it Cap or Facts before time runs out.',
    status: 'ready', screen: 'quiz', modes: ['solo', 'pass'], players: '1 to 8', cats: ['trivia', 'party'], tag: 'True or false', accent: '#7C6BFF',
  },
  {
    id: 'table-talk', name: 'Table Talk', hook: 'Conversation starters for the whole table.',
    about: 'Draw a card, answer the question, pass the phone. Funny, deep and everything in between.',
    status: 'ready', screen: 'talk', modes: ['pass'], players: '2 or more', cats: ['party', 'date'], tag: 'Conversation', accent: '#F4C05A',
  },
  {
    id: 'pick-your-poison', name: 'Pick Your Poison', hook: 'Two choices. Pick one. Defend it.',
    about: 'Two choices hit the screen. Everybody picks one in secret, then the table sees the split. Defend your pick.',
    status: 'ready', screen: 'poison', modes: ['pass'], players: '2 or more', cats: ['party', 'date'], tag: 'This or that', accent: '#3EE07F',
  },
  {
    id: 'hot-seat', name: 'The Hot Seat', hook: 'Answer fast. No dodging.',
    about: 'One player takes the seat. The table reads questions and the clock runs. Answer or dodge, and the most answers wins.',
    status: 'ready', screen: 'hotseat', modes: ['pass'], players: '2 or more', cats: ['party', 'date'], tag: 'Answer fast', accent: '#FF3049',
  },
  {
    id: 'word-rush', name: 'Word Rush', hook: 'Name as many as you can before the buzzer.',
    about: 'Get a category and 60 seconds. Type as many answers as you can. Every real answer scores.',
    status: 'ready', screen: 'rush', modes: ['solo', 'pass'], players: '1 or more', cats: ['trivia', 'arcade'], tag: 'Beat the clock', accent: '#3FD0FF',
  },
  {
    id: 'memory-mix', name: 'Memory Mix', hook: 'Flip, match, beat the clock.',
    about: 'Find every matching pair before time runs out. Three difficulty levels.',
    status: 'ready', screen: 'memory', modes: ['solo'], players: '1', cats: ['arcade'], tag: 'Flip and match', accent: '#FF4FA3',
  },
  {
    id: 'domino-lounge', name: 'Domino Lounge', hook: 'Slap them down. Count your fives.',
    about: 'Classic draw dominoes with a double six set. Match the ends, draw when you are stuck, first to 100 points wins.',
    status: 'ready', screen: 'domino', modes: ['solo', 'pass'], players: '2', cats: ['cards'], tag: 'Classic draw', accent: '#F4C05A',
  },
  {
    id: 'dice-district', name: 'Dice District', hook: 'Roll, bank and talk a little trash.',
    about: 'Roll six dice, keep what scores, then push your luck or bank it. Roll nothing and you lose the turn. Points only, never money.',
    status: 'ready', screen: 'dice', modes: ['solo', 'pass'], players: '2 or more', cats: ['cards', 'party'], tag: 'Push your luck', accent: '#FF3049',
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
