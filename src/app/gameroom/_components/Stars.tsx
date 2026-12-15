'use client'

import { Star } from 'lucide-react'

/** 1 to 5 star picker. Arrow keys work; `optional` ratings can be cleared by tapping the same star. */
export function Stars({ label, value, onChange, small, optional }: { label: string; value: number; onChange: (n: number) => void; small?: boolean; optional?: boolean }) {
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); onChange(Math.min(5, value + 1)) }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); onChange(Math.max(optional ? 0 : 1, value - 1)) }
  }
  return (
    <div className={`gr-stars${small ? ' small' : ''}`} role="radiogroup" aria-label={label} onKeyDown={onKey}>
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={n <= value}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          tabIndex={n === (value || 1) ? 0 : -1}
          onClick={() => onChange(optional && value === n ? 0 : n)}
        >
          <Star size={small ? 26 : 34} fill={n <= value ? 'currentColor' : 'none'} />
        </button>
      ))}
    </div>
  )
}
