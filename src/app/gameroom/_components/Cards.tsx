'use client'

// GameRoom playing cards: an original ivory face with gold trimmed court
// medallions and a red and black back with the GR monogram. Sized by the
// width of whatever holds them (cards are their own size container).

import { cardName, isRed, rankLabel, type Card, type Suit } from '@/lib/gameroom/games/cards'

const SUIT_PATH: Record<Suit, string> = {
  s: 'M12 2 C9 7 3 10 3 15 C3 18.3 5.5 20 8 20 C9.6 20 10.8 19.3 11.4 18.4 L10 23 H14 L12.6 18.4 C13.2 19.3 14.4 20 16 20 C18.5 20 21 18.3 21 15 C21 10 15 7 12 2 Z',
  h: 'M12 22 C7 17 2 13.4 2 8.4 C2 5 4.6 2.6 7.6 2.6 C9.6 2.6 11.2 3.7 12 5.3 C12.8 3.7 14.4 2.6 16.4 2.6 C19.4 2.6 22 5 22 8.4 C22 13.4 17 17 12 22 Z',
  d: 'M12 1.5 L20.5 12 L12 22.5 L3.5 12 Z',
  c: 'M12 2.4 a4.6 4.6 0 0 1 4.3 6.3 a4.6 4.6 0 1 1 -1.6 7.7 L15.8 22 H8.2 L9.3 16.4 a4.6 4.6 0 1 1 -1.6 -7.7 A4.6 4.6 0 0 1 12 2.4 Z',
}

export function SuitMark({ suit, className }: { suit: Suit; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path d={SUIT_PATH[suit]} fill="currentColor" />
    </svg>
  )
}

export interface PlayingCardProps {
  card?: Card | null
  /** Face down (or no card given). */
  down?: boolean
  selected?: boolean
  /** Can be played right now. */
  live?: boolean
  hint?: boolean
  /** Plays the deal-in animation; pass a stagger in ms. */
  deal?: number
  className?: string
  style?: React.CSSProperties
}

export function PlayingCard({ card, down, selected, live, hint, deal, className = '', style }: PlayingCardProps) {
  const back = down || !card
  const st = deal !== undefined ? { ...style, animationDelay: `${deal}ms` } : style
  if (back) {
    return (
      <span className={`gr-pc gr-pc-back ${deal !== undefined ? 'gr-pc-deal' : ''} ${className}`} style={st} role="img" aria-label="Face down card" data-hint={hint || undefined}>
        <span className="gr-pc-mono gr-marquee gr-italic"><span className="gr-chrome-text">G</span><span className="gr-red-text">R</span></span>
      </span>
    )
  }
  const red = isRed(card.suit)
  const court = card.rank >= 11
  const label = rankLabel(card.rank)
  return (
    <span
      className={`gr-pc gr-pc-face ${deal !== undefined ? 'gr-pc-deal' : ''} ${className}`}
      style={st}
      data-red={red || undefined}
      data-selected={selected || undefined}
      data-live={live || undefined}
      data-hint={hint || undefined}
      role="img"
      aria-label={cardName(card)}
    >
      <span className="gr-pc-corner"><b>{label}</b><SuitMark suit={card.suit} /></span>
      {court ? (
        <span className="gr-pc-court"><span className="gr-marquee">{label}</span><SuitMark suit={card.suit} /></span>
      ) : (
        <SuitMark suit={card.suit} className={`gr-pc-pip ${card.rank === 1 ? 'gr-pc-ace' : ''}`} />
      )}
      <span className="gr-pc-corner gr-pc-corner-b"><b>{label}</b><SuitMark suit={card.suit} /></span>
    </span>
  )
}

/** An empty spot on the table where a card or pile goes. */
export function CardSlot({ label, children, active, className = '' }: { label?: string; children?: React.ReactNode; active?: boolean; className?: string }) {
  return <span className={`gr-pc gr-pc-slot ${className}`} data-active={active || undefined}>{children ?? (label && <span className="gr-pc-slot-label">{label}</span>)}</span>
}
