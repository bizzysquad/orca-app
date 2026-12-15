// Spades HQ rule configuration. Stored as JSON on sp_tournaments.rules and
// snapshotted onto sp_matches.rules when a match starts, so editing house
// rules later never changes how an already running match is scored.
//
// This file is imported by both Next.js and the node:test suite, so it only
// uses erasable TypeScript (no enums, no parameter properties).

export type BiddingMode = 'individual' | 'captain'
export type BidOrder = 'simultaneous' | 'sequential'
export interface RuleSection { title: string; items: string[] }

export interface Rules {
  biddingMode: BiddingMode
  bidOrder: BidOrder
  minTeamBid: number
  maxBid: number
  nilAllowed: boolean
  blindNilAllowed: boolean
  pointsPerBook: number
  // Points lost per book bid when a team is set. 0 = a set scores nothing.
  setPenaltyPerBook: number
  bagValue: number
  // Bags off (default): extra books still score bagValue points each, but
  // they are not counted and there is never a bag penalty.
  bagsEnabled: boolean
  bagLimit: number
  bagPenalty: number
  initialBags: number
  targetDefault: number
  targetFinal: number
  timeDefaultMin: number
  timeFinalMin: number
  requireCaptainApproval: boolean
  // Games a team must win to take the match. 1 = single game, 2 = best of 3.
  gamesToWin: number
  // false = no bracket: the director pairs teams into individual games and
  // just keeps score (open play). Winners do not advance.
  useBracket: boolean
  // Started by players from the home page: no director, starts when both
  // captains are ready, results are final automatically.
  selfServe: boolean
  // 'one' = a single scorekeeper (any captain at the table) enters every bid
  // and the books for both teams. 'two' = each team's captain enters their own.
  scorekeeping: 'one' | 'two'
  // Registrations are approved automatically up to the team limit.
  autoApprove: boolean
  renegePolicy: 'lose_bid_award_opponent'
  // Director written rules page. Empty means the page is generated from the
  // settings above (ruleSummary).
  customSections: RuleSection[]
  // Played for the trophy: counts on the Winners page records.
  championship: boolean
  // The first hand of every game has no bidding: each team scores the books
  // it takes, as if it had bid them.
  firstHandBidsItself: boolean
  // Set on a match once it starts (never on the event): the player who keeps
  // score at that table, and the seat (0 to 3) that dealt the first hand.
  scorekeeperPlayerId: string | null
  firstDealer: number | null
  // Set on a tournament someone submitted from the public tournaments page.
  // It stays hidden (status draft) until the director approves it.
  submission: Submission | null
}

export interface Submission {
  status: 'pending' | 'approved'
  organizer: string
  contact: string
  submittedAt: string
}

export const DEFAULT_RULES: Rules = {
  biddingMode: 'captain',
  bidOrder: 'simultaneous',
  minTeamBid: 4,
  maxBid: 13,
  nilAllowed: false,
  blindNilAllowed: false,
  pointsPerBook: 1,
  setPenaltyPerBook: 0,
  bagValue: 0,
  bagsEnabled: false,
  bagLimit: 10,
  bagPenalty: 100,
  initialBags: 0,
  targetDefault: 25,
  targetFinal: 25,
  timeDefaultMin: 50,
  timeFinalMin: 70,
  requireCaptainApproval: false,
  gamesToWin: 1,
  useBracket: true,
  selfServe: false,
  scorekeeping: 'two',
  autoApprove: true,
  renegePolicy: 'lose_bid_award_opponent',
  customSections: [],
  championship: false,
  firstHandBidsItself: false,
  scorekeeperPlayerId: null,
  firstDealer: null,
  submission: null,
}

// House rules for tournaments created from the director page: 10 points per
// book bid, no bid minimum, first hand bids itself, one scorekeeper per table,
// no clock, sign ups approved automatically.
export const HOUSE_RULES: Partial<Rules> = {
  biddingMode: 'captain', minTeamBid: 0, pointsPerBook: 10, setPenaltyPerBook: 0, bagValue: 0, bagsEnabled: false,
  targetDefault: 250, targetFinal: 250, timeDefaultMin: 0, timeFinalMin: 0, scorekeeping: 'one', autoApprove: true,
  firstHandBidsItself: true, requireCaptainApproval: false,
}

function int(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(n)))
}

export function normalizeRules(raw: unknown): Rules {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Rules, unknown>>
  const d = DEFAULT_RULES
  return {
    biddingMode: r.biddingMode === 'individual' ? 'individual' : 'captain',
    bidOrder: r.bidOrder === 'sequential' ? 'sequential' : 'simultaneous',
    minTeamBid: int(r.minTeamBid, d.minTeamBid, 0, 13),
    maxBid: 13,
    // Nil scoring is not implemented in this engine, so it is always off.
    nilAllowed: false,
    blindNilAllowed: false,
    pointsPerBook: int(r.pointsPerBook, d.pointsPerBook, 1, 100),
    // Events saved before this setting existed used classic scoring, where a
    // set cost the same as a made bid earned.
    setPenaltyPerBook: r.setPenaltyPerBook !== undefined ? int(r.setPenaltyPerBook, d.setPenaltyPerBook, 0, 100) : r.pointsPerBook !== undefined ? int(r.pointsPerBook, 10, 1, 100) : d.setPenaltyPerBook,
    bagValue: int(r.bagValue, d.bagValue, 0, 10),
    bagsEnabled: r.bagsEnabled === true,
    bagLimit: int(r.bagLimit, d.bagLimit, 1, 100),
    bagPenalty: int(r.bagPenalty, d.bagPenalty, 0, 1000),
    initialBags: int(r.initialBags, d.initialBags, 0, 99),
    targetDefault: int(r.targetDefault, d.targetDefault, 10, 2000),
    targetFinal: int(r.targetFinal, d.targetFinal, 10, 2000),
    timeDefaultMin: int(r.timeDefaultMin, d.timeDefaultMin, 0, 600),
    timeFinalMin: int(r.timeFinalMin, d.timeFinalMin, 0, 600),
    requireCaptainApproval: r.requireCaptainApproval === true,
    gamesToWin: int(r.gamesToWin, d.gamesToWin, 1, 3),
    useBracket: r.useBracket === false ? false : true,
    selfServe: r.selfServe === true,
    scorekeeping: r.scorekeeping === 'one' ? 'one' : 'two',
    autoApprove: r.autoApprove === false ? false : true,
    renegePolicy: 'lose_bid_award_opponent',
    customSections: cleanSections(r.customSections),
    championship: r.championship === true,
    firstHandBidsItself: r.firstHandBidsItself === true,
    scorekeeperPlayerId: typeof r.scorekeeperPlayerId === 'string' && r.scorekeeperPlayerId ? r.scorekeeperPlayerId : null,
    firstDealer: typeof r.firstDealer === 'number' && Number.isInteger(r.firstDealer) && r.firstDealer >= 0 && r.firstDealer <= 3 ? r.firstDealer : null,
    submission: cleanSubmission(r.submission),
  }
}

function cleanSubmission(raw: unknown): Submission | null {
  if (!raw || typeof raw !== 'object') return null
  const x = raw as Record<string, unknown>
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
  return {
    status: x.status === 'approved' ? 'approved' : 'pending',
    organizer: str(x.organizer, 60),
    contact: str(x.contact, 80),
    submittedAt: str(x.submittedAt, 40),
  }
}

function cleanSections(raw: unknown): RuleSection[] {
  if (!Array.isArray(raw)) return []
  const out: RuleSection[] = []
  for (const sec of raw.slice(0, 20)) {
    if (!sec || typeof sec !== 'object') continue
    const title = typeof (sec as any).title === 'string' ? (sec as any).title.trim().slice(0, 80) : ''
    const items = Array.isArray((sec as any).items)
      ? (sec as any).items.filter((i: unknown) => typeof i === 'string').map((i: string) => i.trim().slice(0, 300)).filter(Boolean).slice(0, 30)
      : []
    if (title || items.length) out.push({ title: title || 'Rules', items })
  }
  return out
}

// What /spades/rules shows: the director's own text if set, otherwise the
// generated summary of the scoring settings.
export function displayRules(r: Rules): RuleSection[] {
  return r.customSections.length ? r.customSections : ruleSummary(r)
}

// Human readable rule list, shared by /spades/rules and the print sheets.
export function ruleSummary(r: Rules): RuleSection[] {
  return [
    {
      title: 'The Deck',
      items: [
        'Joker deck: 54 cards with a Big Joker and a Little Joker.',
        'The 2 of Hearts and 2 of Diamonds are removed, leaving 52 cards.',
        'Deal 13 cards to each of the four players, clockwise.',
      ],
    },
    {
      title: 'Trump Order (high to low)',
      items: [
        'Big Joker, Little Joker, 2 of Spades, Ace of Spades, King, Queen, Jack, then spades down to the 3.',
        'Both jokers always count as spades.',
      ],
    },
    {
      title: 'Bidding',
      items: [
        'Partners sit across from each other. Every player bids before every hand.',
        r.minTeamBid ? `Bids are whole numbers from 0 to ${r.maxBid}. Each team must bid at least ${r.minTeamBid} books combined.` : `Each team bids a whole number from 0 to ${r.maxBid}. No minimum.`,
        ...(r.firstHandBidsItself ? ['First hand of every game: no bidding. The books bid themselves, so each team scores for every book it takes.'] : []),
        'No nil, no blind nil, no Boston, no special bid bonuses.',
        r.scorekeeping === 'one' ? 'Each table picks one scorekeeper who enters both team bids and the books. Nobody else needs to touch a phone.' : 'Each team captain enters both partners bids and their own books. Partners do not need a phone.',
        r.bidOrder === 'sequential'
          ? 'Bids are entered in seat order starting left of the dealer, and earlier bids are visible.'
          : 'Bids are entered at the same time and stay hidden from the other team until all four are locked.',
      ],
    },
    {
      title: 'Play',
      items: [
        'The player to the left of the dealer leads. The deal rotates clockwise every hand.',
        'Follow suit when you can. Spades cannot be led until broken, unless you only hold spades.',
        'The highest spade wins a trick with a spade in it. Otherwise the highest card of the suit led wins.',
      ],
    },
    {
      title: 'Scoring',
      items: [
        `Make your bid: ${r.pointsPerBook} point${r.pointsPerBook === 1 ? '' : 's'} per book bid.${r.bagValue ? ` Each extra book adds ${r.bagValue}.` : ' Extra books earn nothing.'}`,
        r.setPenaltyPerBook ? `Get set: lose ${r.setPenaltyPerBook} point${r.setPenaltyPerBook === 1 ? '' : 's'} per book bid.` : 'Get set (fewer books than you bid): 0 points for that hand.',
        ...(r.bagsEnabled ? [`Extra books count as bags. Every ${r.bagLimit} bags costs ${r.bagPenalty} points. Leftover bags carry over.`] : ['No bags.']),
        `Example: bid 5, win 7 = ${5 * r.pointsPerBook + 2 * r.bagValue}. Bid 5, win 4 = ${-5 * r.setPenaltyPerBook === 0 ? 0 : -5 * r.setPenaltyPerBook}.`,
        r.scorekeeping === 'one' ? 'When all 13 books are played, the scorekeeper enters the books one team took. The other team gets the rest of the 13.' : 'When all 13 books are played, each captain enters the books on their side. The two numbers must add up to 13.',
      ],
    },
    {
      title: 'Winning a Match',
      items: [
        r.targetDefault === r.targetFinal ? `Every game plays to ${r.targetDefault}.` : `Opening rounds play to ${r.targetDefault}. The final plays to ${r.targetFinal}.`,
        ...(r.timeDefaultMin || r.timeFinalMin ? [`Time limit: ${r.timeDefaultMin} minutes for opening rounds and semifinals, ${r.timeFinalMin} minutes for the final.`] : ['No clock. Games play until a team reaches the target.']),
        'The target is checked only after a hand is officially verified. If both teams pass it, the higher score wins.',
        ...(r.timeDefaultMin || r.timeFinalMin ? ['When time runs out, the hand in progress is finished and the higher score wins.'] : []),
        'Tied? Tiebreaker hands are played until one team leads.',
        ...(r.gamesToWin > 1 ? [`Series: first team to win ${r.gamesToWin} games takes the match. Scores and bags reset every game.`] : []),
      ],
    },
    {
      title: 'Reneges and Disputes',
      items: [
        'Suspected reneges are flagged in the app and reviewed by a table supervisor. An accusation alone changes nothing.',
        'A confirmed renege: the offending team loses its bid points, the other team scores 10 per book it bid, and no bags are awarded that hand.',
        'Supervisor and director rulings are final and every ruling is recorded.',
      ],
    },
    {
      title: 'House Rules',
      items: [
        'No gambling, betting, side bets, or wagering of any kind is permitted.',
        'Registration is free. The championship trophy is recognition only.',
      ],
    },
  ]
}
