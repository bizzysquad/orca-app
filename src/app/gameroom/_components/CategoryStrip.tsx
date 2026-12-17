import Link from 'next/link'
import { Brain, Joystick, PartyPopper, Spade } from 'lucide-react'
import { CATEGORIES, type CategoryId } from '@/lib/gameroom/registry'

export const CAT_ICON: Record<CategoryId, typeof Spade> = { cards: Spade, arcade: Joystick, trivia: Brain, party: PartyPopper }

/** The four sections as one row of tiles. */
export function CategoryStrip({ active }: { active?: CategoryId }) {
  return (
    <nav className="gr-cats" aria-label="Game sections">
      {CATEGORIES.map(c => {
        const Icon = CAT_ICON[c.id]
        return (
          <Link key={c.id} href={`/gameroom/${c.slug}`} aria-current={c.id === active ? 'page' : undefined}>
            <Icon size={30} strokeWidth={1.6} className={c.id === 'arcade' || c.id === 'party' ? 'gr-red' : undefined} />
            <span>{c.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
