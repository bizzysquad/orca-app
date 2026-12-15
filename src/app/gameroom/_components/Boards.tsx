'use client'

import type { Seat } from '@/lib/gameroom/engine'
import type { TicState } from '@/lib/gameroom/games/tictac'
import { COLS, ROWS, type RowState } from '@/lib/gameroom/games/fourrow'

export const SEAT_COLOR = ['var(--gr-lime)', 'var(--gr-pink)']

function Mark({ seat }: { seat: Seat }) {
  return seat === 0 ? (
    <svg viewBox="0 0 40 40" width="62%" height="62%" aria-hidden="true">
      <path d="M8 8 L32 32 M32 8 L8 32" stroke={SEAT_COLOR[0]} strokeWidth="6" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 40 40" width="62%" height="62%" aria-hidden="true">
      <circle cx="20" cy="20" r="13" fill="none" stroke={SEAT_COLOR[1]} strokeWidth="6" />
    </svg>
  )
}

export function markName(seat: Seat) { return seat === 0 ? 'X' : 'O' }

export function TicBoard({ state, line, disabled, onMove }: { state: TicState; line: number[]; disabled: boolean; onMove: (m: number) => void }) {
  return (
    <div className="gr-ttt" role="grid" aria-label="Tic Tac Throwdown board">
      {state.cells.map((c, i) => (
        <button
          key={i}
          type="button"
          role="gridcell"
          disabled={disabled || c !== null}
          data-win={line.includes(i)}
          onClick={() => onMove(i)}
          aria-label={`Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${c === null ? 'empty' : markName(c)}`}
        >
          {c !== null && <Mark seat={c} />}
        </button>
      ))}
    </div>
  )
}

export function FourBoard({ state, line, disabled, onMove }: { state: RowState; line: number[]; disabled: boolean; onMove: (col: number) => void }) {
  return (
    <div className="gr-c4" aria-label="Four in a Row board">
      <div className="gr-c4-cols">
        {Array.from({ length: COLS }).map((_, col) => {
          const full = state.cells[col] !== null
          const filled = Array.from({ length: ROWS }).filter((__, r) => state.cells[r * COLS + col] !== null).length
          return (
            <button
              key={col}
              type="button"
              className="gr-c4-col"
              disabled={disabled || full}
              onClick={() => onMove(col)}
              aria-label={`Column ${col + 1}, ${full ? 'full' : `${filled} of ${ROWS} filled`}`}
            >
              {Array.from({ length: ROWS }).map((__, r) => {
                const idx = r * COLS + col
                const v = state.cells[idx]
                return (
                  <span
                    key={`${idx}-${v ?? 'e'}`}
                    className="gr-c4-cell"
                    data-seat={v ?? undefined}
                    data-win={line.includes(idx)}
                    data-drop={state.last === idx}
                  />
                )
              })}
            </button>
          )
        })}
      </div>
    </div>
  )
}
