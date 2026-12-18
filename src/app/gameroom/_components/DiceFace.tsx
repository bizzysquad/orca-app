const SPOTS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }

/** One red die, for show (Cee-Lo, Craps). */
export function Die({ value, rolling }: { value: number; rolling?: boolean }) {
  return (
    <span className="gr-die" data-static="true" data-rolling={rolling || undefined} role="img" aria-label={`Die showing ${value}`}>
      {Array.from({ length: 9 }).map((_, k) => <span key={k} className={SPOTS[value]?.includes(k) ? 'gr-pip' : undefined} />)}
    </span>
  )
}

/** A row of dice, or blank dice before the first roll. */
export function DiceRow({ dice, count, rolling }: { dice: number[] | null; count: number; rolling?: boolean }) {
  return (
    <div className="flex justify-center gap-3" aria-live="polite">
      {(dice && dice.length ? dice : Array(count).fill(0)).map((d, i) =>
        d ? <Die key={i} value={d} rolling={rolling} /> : <span key={i} className="gr-die gr-die-blank" data-static="true" aria-hidden="true" />)}
    </div>
  )
}
