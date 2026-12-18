// The GameRoom game list. Every screen (home, all games, play, stats API)
// reads from here, so adding a game means adding one entry plus its module.
// Names are provisional until trademark availability has been reviewed.

export type GameStatus = 'ready' | 'soon' | 'external'
export type GameMode = 'solo' | 'pass' | 'online'
export type CategoryId = 'cards' | 'arcade' | 'trivia' | 'party'

/**
 * Sections of the GameRoom. Every game sits in exactly one, so no game shows
 * up twice. Multiplayer is its own page built from game modes.
 */
export const CATEGORIES: { id: CategoryId; label: string; short: string; slug: string; blurb: string }[] = [
  { id: 'cards', label: 'Table Games', short: 'Table', slug: 'cards', blurb: 'Spades, dominoes, dice and the table games you grew up on.' },
  { id: 'arcade', label: 'Arcade', short: 'Arcade', slug: 'arcade', blurb: 'Quick rounds, high scores and one more try.' },
  { id: 'trivia', label: 'Trivia', short: 'Trivia', slug: 'trivia', blurb: 'Music, culture, throwbacks. Prove you know.' },
  { id: 'party', label: 'Party & Date Night', short: 'Party', slug: 'party', blurb: 'Get the whole table talking, or just the two of you.' },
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
  screen?: 'duel' | 'quiz' | 'talk' | 'poison' | 'hotseat' | 'rush' | 'memory' | 'domino' | 'ceelo' | 'craps' | 'blackjack' | 'tonk' | 'pittypat' | 'solitaire' | 'maze' | 'blocks'
    | 'never' | 'truthdare' | 'likely' | 'flags' | 'thisthat' | 'knowme' | 'hottake' | 'twotruths' | 'story'
  /** Where the card goes for games that live elsewhere (Spades). */
  href?: string
  modes: GameMode[]
  players: string
  /** The one section this game lives in. */
  cat: CategoryId
  /** Two or three words for tiles. */
  tag: string
  /** Card color. Picked so neighbors in the grid never match. */
  accent: string
}

export const GAMES: GameInfo[] = [
  {
    id: 'four-in-a-row', name: 'Four in a Row', hook: 'Drop pieces. Line up four. Talk your talk.',
    about: 'Take turns dropping pieces into the grid. First to line up four across, down or corner to corner takes it.',
    status: 'ready', screen: 'duel', modes: ['solo', 'pass', 'online'], players: '1 to 2', cat: 'arcade', tag: 'Strategy', accent: '#FF3049',
  },
  {
    id: 'maze-rush', name: 'Maze Rush', hook: 'Grab the notes. Dodge the Static.',
    about: 'You are the record. Spin through a brand new maze every level collecting notes while the Static bots hunt you. Hit a Bass Drop pad to stun them and bust them back to the booth.',
    status: 'ready', screen: 'maze', modes: ['solo'], players: '1', cat: 'arcade', tag: 'Maze chase', accent: '#F4C05A',
  },
  {
    id: 'block-district', name: 'Block District', hook: 'Stack the buildings. Clear the rows.',
    about: 'Buildings drop onto the lot. Fill a row to clear it, chain clears for combos and catch the Spark blocks that blast a whole column.',
    status: 'ready', screen: 'blocks', modes: ['solo'], players: '1', cat: 'arcade', tag: 'Stack and clear', accent: '#7C6BFF',
  },
  {
    id: 'tic-tac-throwdown', name: 'Tic Tac Throwdown', hook: 'Three in a row. Quick rounds, long rivalries.',
    about: 'Claim squares one at a time. Three in a row across, down or corner to corner wins the round.',
    status: 'ready', screen: 'duel', modes: ['solo', 'pass', 'online'], players: '1 to 2', cat: 'arcade', tag: 'Quick rounds', accent: '#3FD0FF',
  },
  {
    id: 'spades', name: 'Spades', hook: 'The house game. Play the computer, your crew or a tournament.',
    about: 'DJ Maskoff Presents R&B Spades: play against the computer, open a table with friends or join a tournament.',
    status: 'external', href: '/spades', modes: ['solo', 'online'], players: '4', cat: 'cards', tag: 'House game', accent: '#F4C05A',
  },
  {
    id: 'pitty-pat', name: 'Pitty Pat', hook: 'Pair the top card. Empty your hand first.',
    about: 'The Southern card table classic. Five cards each and 2s are wild. Lay down your pairs, pair the top of the discard pile or pluck from the stock, then throw a card. First to empty their hand wins.',
    status: 'ready', screen: 'pittypat', modes: ['solo', 'pass', 'online'], players: '2 to 4', cat: 'cards', tag: 'Pair up', accent: '#FF3049',
  },
  {
    id: 'solitaire', name: 'Solitaire', hook: 'Klondike, built for your thumb.',
    about: 'Classic Klondike with draw 1 or draw 3. Tap to move, undo anything, ask for a hint and race your best time.',
    status: 'ready', screen: 'solitaire', modes: ['solo'], players: '1', cat: 'cards', tag: 'Klondike', accent: '#3EE07F',
  },
  {
    id: 'culture-check', name: 'Trivia Takeover', hook: 'Eleven categories. Streaks, lifelines and sudden death.',
    about: 'Hip hop, R&B, culture, the eras, Black cinema, internet culture and more. Play classic, sudden death or a sixty second blitz.',
    status: 'ready', screen: 'quiz', modes: ['solo', 'pass', 'online'], players: '1 to 8', cat: 'trivia', tag: 'Eleven categories', accent: '#FF8A3D',
  },
  {
    id: 'who-am-i', name: 'Who Am I?', hook: 'Clue by clue. Guess early, score big.',
    about: 'Clues drop one at a time, hardest first. Lock in your guess whenever you know it. The fewer clues you need, the more you score.',
    status: 'ready', screen: 'quiz', modes: ['solo', 'pass', 'online'], players: '1 to 8', cat: 'trivia', tag: 'Progressive clues', accent: '#F4C05A',
  },
  {
    id: 'before-or-after', name: 'Before or After', hook: 'Which came first? Trust your timeline.',
    about: 'Two moments in music, sports, tech and history. Call whether the first one happened before or after the second.',
    status: 'ready', screen: 'quiz', modes: ['solo', 'pass', 'online'], players: '1 to 8', cat: 'trivia', tag: 'Timeline', accent: '#3FD0FF',
  },
  {
    id: 'one-doesnt-belong', name: 'One Doesn\'t Belong', hook: 'Four picks. One imposter.',
    about: 'Four names, places or things. Three have something in common. Find the one that doesn\'t fit.',
    status: 'ready', screen: 'quiz', modes: ['solo', 'pass', 'online'], players: '1 to 8', cat: 'trivia', tag: 'Spot the odd one', accent: '#3EE07F',
  },
  {
    id: 'finish-the-phrase', name: 'Finish the Phrase', hook: 'The sayings every household knows.',
    about: 'Sayings you heard from your grandmother, your coach and the whole family. Finish them before time runs out.',
    status: 'ready', screen: 'quiz', modes: ['solo', 'pass', 'online'], players: '1 to 8', cat: 'trivia', tag: 'Sayings', accent: '#FF4FA3',
  },
  {
    id: 'cap-or-facts', name: 'Cap or Facts', hook: 'True or false, against the clock.',
    about: 'A statement hits the screen. Call it Cap or Facts before time runs out.',
    status: 'ready', screen: 'quiz', modes: ['solo', 'pass', 'online'], players: '1 to 8', cat: 'trivia', tag: 'True or false', accent: '#7C6BFF',
  },
  {
    id: 'table-talk', name: 'Conversation Starters', hook: 'Questions that get the whole table talking.',
    about: 'Draw a card, answer the question, pass the phone. Funny, deep and everything in between.',
    status: 'ready', screen: 'talk', modes: ['pass'], players: '2 or more', cat: 'party', tag: 'Conversation', accent: '#F4C05A',
  },
  {
    id: 'pick-your-poison', name: 'Would You Rather', hook: 'Two choices. Pick one. Defend it.',
    about: 'Two choices hit the screen. Everybody picks one in secret, then the table sees the split. Defend your pick.',
    status: 'ready', screen: 'poison', modes: ['pass', 'online'], players: '2 or more', cat: 'party', tag: 'Pick a side', accent: '#3EE07F',
  },
  {
    id: 'never-have-i-ever', name: 'Never Have I Ever', hook: 'Done it? Lose a life. Last one standing wins.',
    about: 'Read the card and tap everyone who has done it. They lose a life. Last one standing, or the cleanest record when the deck runs out, takes it.',
    status: 'ready', screen: 'never', modes: ['pass'], players: '2 to 12', cat: 'party', tag: 'Confessions', accent: '#FF4FA3',
  },
  {
    id: 'truth-or-dare', name: 'Truth or Dare', hook: 'Spill it or prove it. Dares pay double.',
    about: 'On your turn pick truth, dare or let the phone decide. Truths are worth a point, dares are worth two, and chickening out is worth nothing.',
    status: 'ready', screen: 'truthdare', modes: ['pass'], players: '2 to 12', cat: 'party', tag: 'Spill or prove', accent: '#FF3049',
  },
  {
    id: 'most-likely-to', name: 'Who\'s Most Likely To', hook: 'Point on three. No take backs.',
    about: 'Read the card, then everybody points at once or votes in secret. Every card crowns somebody, and the end shows who collected the most titles.',
    status: 'ready', screen: 'likely', modes: ['pass', 'online'], players: '3 to 12', cat: 'party', tag: 'Point and vote', accent: '#F4C05A',
  },
  {
    id: 'red-flag-green-flag', name: 'Red Flag or Green Flag', hook: 'Deal breaker or keeper? Make the call.',
    about: 'A behavior hits the screen and everybody calls it red or green. Out loud or in secret. The end crowns the pickiest and the most forgiving.',
    status: 'ready', screen: 'flags', modes: ['solo', 'pass', 'online'], players: '1 to 12', cat: 'party', tag: 'Make the call', accent: '#3EE07F',
  },
  {
    id: 'how-well-do-you-know-me', name: 'How Well Do You Know Me', hook: 'One answers. Everybody guesses.',
    about: 'The star answers questions about themself in secret, then everybody guesses how they answered. Take turns in the spotlight and see who really knows the crew.',
    status: 'ready', screen: 'knowme', modes: ['pass'], players: '2 to 8', cat: 'party', tag: 'Guess their answer', accent: '#7C6BFF',
  },
  {
    id: 'this-or-that', name: 'This or That', hook: 'Quick picks on a shot clock. Go with your gut.',
    about: 'Two words, a few seconds, no overthinking. Everyone takes the same speed round, then the phone shows who thinks alike.',
    status: 'ready', screen: 'thisthat', modes: ['solo', 'pass', 'online'], players: '1 to 8', cat: 'party', tag: 'Speed round', accent: '#3FD0FF',
  },
  {
    id: 'couples-compatibility', name: 'Couples Compatibility', hook: 'Same answers? See how in sync you are.',
    about: 'Each of you answers for yourself and guesses the other, in secret. Then see your match score, how well you read each other, and what to talk about.',
    status: 'ready', screen: 'knowme', modes: ['pass'], players: '2', cat: 'party', tag: 'Match score', accent: '#FF3049',
  },
  {
    id: 'unpopular-opinions', name: 'Unpopular Opinions', hook: 'Take a side. Win the room.',
    about: 'You get a hot take and say where you stand, then make your case before the clock runs out. Every person you win over is a point.',
    status: 'ready', screen: 'hottake', modes: ['pass'], players: '2 to 12', cat: 'party', tag: 'Hot takes', accent: '#FF8A3D',
  },
  {
    id: 'two-truths-and-a-lie', name: 'Two Truths and a Lie', hook: 'Two are real. One is cap. Spot it.',
    about: 'Type two truths and a lie in private. The phone shuffles them, the table points at the lie, then the reveal. Catch it for a point, fool them for a point.',
    status: 'ready', screen: 'twotruths', modes: ['pass'], players: '2 to 10', cat: 'party', tag: 'Spot the lie', accent: '#F4C05A',
  },
  {
    id: 'finish-the-story', name: 'Finish the Story', hook: 'One line each. Nobody knows where it ends.',
    about: 'The phone deals an opening line and everyone adds the next one. In blind mode you only see the line before yours. Then read the whole thing out loud.',
    status: 'ready', screen: 'story', modes: ['solo', 'pass'], players: '1 to 10', cat: 'party', tag: 'Write together', accent: '#7C6BFF',
  },
  {
    id: 'hot-seat', name: 'The Hot Seat', hook: 'Answer fast. No dodging.',
    about: 'One player takes the seat. The table reads questions and the clock runs. Answer or dodge, and the most answers wins.',
    status: 'ready', screen: 'hotseat', modes: ['pass'], players: '2 or more', cat: 'party', tag: 'Answer fast', accent: '#FF3049',
  },
  {
    id: 'word-rush', name: 'Word Rush', hook: 'Name as many as you can before the buzzer.',
    about: 'Get a category and 60 seconds. Type as many answers as you can. Every real answer scores.',
    status: 'ready', screen: 'rush', modes: ['solo', 'pass'], players: '1 or more', cat: 'arcade', tag: 'Beat the clock', accent: '#3FD0FF',
  },
  {
    id: 'memory-mix', name: 'Memory Mix', hook: 'Flip, match, beat the clock.',
    about: 'Find every matching pair before time runs out. Three difficulty levels.',
    status: 'ready', screen: 'memory', modes: ['solo'], players: '1', cat: 'arcade', tag: 'Flip and match', accent: '#FF4FA3',
  },
  {
    id: 'domino-lounge', name: 'Domino Lounge', hook: 'Slap them down. Count your fives.',
    about: 'Classic draw dominoes with a double six set. Match the ends, draw when you are stuck, first to 100 points wins.',
    status: 'ready', screen: 'domino', modes: ['solo', 'pass'], players: '2', cat: 'cards', tag: 'Classic draw', accent: '#F4C05A',
  },
  {
    id: 'cee-lo', name: 'Cee-Lo', hook: 'Three dice. 4 5 6 takes it all.',
    about: 'Everybody rolls three dice. 4 5 6 wins, trips beat a point, 1 2 3 loses. Best hand takes the round. Points only, never money.',
    status: 'ready', screen: 'ceelo', modes: ['solo', 'pass'], players: '2 to 8', cat: 'cards', tag: 'Three dice', accent: '#FF3049',
  },
  {
    id: 'craps', name: 'Craps', hook: 'Come out rolling. Hit your point.',
    about: 'Take the dice with a stack of points. Bet the Pass Line or Don\'t Pass, then hit your point before a seven. Points only, never money.',
    status: 'ready', screen: 'craps', modes: ['solo'], players: '1', cat: 'cards', tag: 'Hit the point', accent: '#3EE07F',
  },
  {
    id: 'blackjack', name: 'Blackjack', hook: 'Beat the dealer to 21.',
    about: 'You against the dealer. Hit, stand, double down or split, and get closer to 21 without going over. Blackjack pays 3 to 2. Points only, never money.',
    status: 'ready', screen: 'blackjack', modes: ['solo'], players: '1', cat: 'cards', tag: 'Twenty one', accent: '#F4C05A',
  },
  {
    id: 'tonk', name: 'Tonk', hook: 'Spread it, hit it, drop it low.',
    about: 'Five cards each. Spread sets and runs, hit the table, throw a card. Drop when your hand is low, or empty it and Tonk out. Play the computer or pass the phone.',
    status: 'ready', screen: 'tonk', modes: ['solo', 'pass'], players: '2 to 4', cat: 'cards', tag: 'Spread and drop', accent: '#7C6BFF',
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
