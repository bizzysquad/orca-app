// Original game icons for the GameRoom lounge: gold line work with red and
// ivory fills, drawn on a 64 box. The gradients live once in <IconDefs/>
// (rendered by Shell), so every icon on the page can reference them.

const GOLD = 'url(#gr-g-gold)'
const RED = 'url(#gr-g-red)'
const IVORY = 'url(#gr-g-ivory)'
const DARK = '#1b120f'
const W = 3

export function IconDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
      <defs>
        <linearGradient id="gr-g-gold" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="60">
          <stop offset="0" stopColor="#fff2c8" />
          <stop offset="0.38" stopColor="#f4c05a" />
          <stop offset="0.72" stopColor="#b07a1f" />
          <stop offset="1" stopColor="#f7d27a" />
        </linearGradient>
        <linearGradient id="gr-g-red" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="60">
          <stop offset="0" stopColor="#ff7a7a" />
          <stop offset="0.5" stopColor="#e3112b" />
          <stop offset="1" stopColor="#8f0014" />
        </linearGradient>
        <linearGradient id="gr-g-ivory" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="60">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#d8cab0" />
        </linearGradient>
        <linearGradient id="gr-g-green" gradientUnits="userSpaceOnUse" x1="0" y1="14" x2="0" y2="50">
          <stop offset="0" stopColor="#7cf0a0" />
          <stop offset="1" stopColor="#119c48" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function GameIcon({ id, size = 52, className }: { id: string; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true" focusable="false"
      fill="none" stroke={GOLD} strokeWidth={W} strokeLinecap="round" strokeLinejoin="round">
      {(ICONS[id] ?? ICONS.fallback)()}
    </svg>
  )
}

const pips = (pts: [number, number][], r = 2.6, fill = '#fff') => pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={r} fill={fill} stroke="none" />)

const ICONS: Record<string, () => JSX.Element> = {
  spades: () => (
    <path d="M32 6 C25 17 10 24 10 36 C10 44 16 49 23 49 C27 49 30 47 31 45 L28 58 H36 L33 45 C34 47 37 49 41 49 C48 49 54 44 54 36 C54 24 39 17 32 6 Z" fill={DARK} />
  ),
  'culture-check': () => (
    <g>
      <circle cx="32" cy="34" r="20" fill={DARK} />
      <path d="M25 29 a7 7 0 1 1 10 6.3 c-2 1 -3 2.4 -3 4.7" />
      <circle cx="32" cy="46" r="2.2" fill={GOLD} stroke="none" />
      <path d="M32 6 v4 M14 12 l3 3 M50 12 l-3 3 M6 30 h4 M54 30 h4" stroke={RED} />
    </g>
  ),
  'cap-or-facts': () => (
    <g>
      <circle cx="23" cy="34" r="15" fill="url(#gr-g-green)" stroke="#0d3b1f" strokeWidth="2" />
      <path d="M16 34 l5 5 l10 -11" stroke="#fff" strokeWidth="4" />
      <circle cx="43" cy="30" r="15" fill={RED} stroke="#4a000a" strokeWidth="2" />
      <path d="M37 24 l12 12 M49 24 l-12 12" stroke="#fff" strokeWidth="4" />
    </g>
  ),
  'table-talk': () => (
    <g>
      <path d="M8 14 h30 a6 6 0 0 1 6 6 v12 a6 6 0 0 1 -6 6 h-18 l-8 7 v-7 h-4 a6 6 0 0 1 -6 -6 v-12 a6 6 0 0 1 6 -6 z" fill={DARK} />
      <path d="M26 30 h26 a6 6 0 0 1 6 6 v10 a6 6 0 0 1 -6 6 h-2 v6 l-8 -6 h-16 a6 6 0 0 1 -6 -6 v-10 a6 6 0 0 1 6 -6 z" fill={DARK} />
      <path d="M16 25 h18" />
      {pips([[33, 41], [39, 41], [45, 41]], 2.4, '#f4c05a')}
    </g>
  ),
  'four-in-a-row': () => (
    <g>
      <rect x="8" y="12" width="48" height="42" rx="8" fill={DARK} />
      {[0, 1, 2].flatMap(r => [0, 1, 2].map(c => {
        const diag = r + c === 2
        const red = (r === 2 && c === 1) || (r === 1 && c === 2)
        return <circle key={`${r}${c}`} cx={20 + c * 12} cy={23 + r * 11} r="4.2" fill={diag ? GOLD : red ? RED : '#0b0706'} stroke="none" />
      }))}
    </g>
  ),
  'tic-tac-throwdown': () => (
    <g>
      <path d="M25 10 v44 M39 10 v44 M10 25 h44 M10 39 h44" />
      <path d="M12 12 l9 9 M21 12 l-9 9 M43 43 l9 9 M52 43 l-9 9" stroke={RED} strokeWidth="3.6" />
      <circle cx="32" cy="32" r="4.6" />
    </g>
  ),
  'domino-lounge': () => (
    <g>
      <g transform="rotate(-18 24 34)">
        <rect x="14" y="14" width="20" height="38" rx="4" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
        <path d="M17 33 h14" stroke="#7a6a52" strokeWidth="1.6" />
        {pips([[20, 20], [28, 28], [24, 24], [20, 40], [28, 46]], 2.2, '#1b120f')}
      </g>
      <g transform="rotate(14 42 30)">
        <rect x="32" y="10" width="20" height="38" rx="4" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
        <path d="M35 29 h14" stroke="#7a6a52" strokeWidth="1.6" />
        {pips([[38, 16], [46, 16], [38, 24], [46, 24], [42, 38]], 2.2, '#1b120f')}
      </g>
    </g>
  ),
  'pitty-pat': () => (
    <g>
      <g transform="rotate(-16 24 36)">
        <rect x="10" y="14" width="26" height="38" rx="4" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
        <path d="M23 26 c-3 4 -7 6 -7 9.5 c0 2.4 1.8 3.6 3.6 3.6 c1.3 0 2.4 -0.6 3 -1.6 l-1 4.4 h3 l-1 -4.4 c0.6 1 1.7 1.6 3 1.6 c1.8 0 3.6 -1.2 3.6 -3.6 c0 -3.5 -4 -5.5 -7.2 -9.5 z" fill={DARK} stroke="none" />
      </g>
      <g transform="rotate(14 40 30)">
        <rect x="28" y="10" width="26" height="38" rx="4" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
        <path d="M41 39 c-4 -4 -8 -6.6 -8 -10.4 c0 -2.4 1.9 -4.2 4.1 -4.2 c1.6 0 3.1 0.9 3.9 2.3 c0.8 -1.4 2.3 -2.3 3.9 -2.3 c2.2 0 4.1 1.8 4.1 4.2 c0 3.8 -4 6.4 -8 10.4 z" fill={RED} stroke="none" />
      </g>
      <path d="M8 10 l4 4 M56 54 l-4 -4" stroke={GOLD} />
    </g>
  ),
  solitaire: () => (
    <g>
      <rect x="8" y="8" width="20" height="28" rx="3.5" fill={RED} stroke="#5a0010" strokeWidth="1.6" />
      <rect x="36" y="8" width="20" height="28" rx="3.5" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
      <path d="M46 14 l5 8 l-5 8 l-5 -8 z" fill={RED} stroke="none" />
      <rect x="22" y="24" width="20" height="28" rx="3.5" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
      <rect x="22" y="34" width="20" height="26" rx="3.5" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
      <path d="M32 40 c-3 4 -6 5.6 -6 8.6 c0 2 1.5 3 3 3 c1.1 0 2 -0.5 2.5 -1.3 l-0.8 3.7 h2.6 l-0.8 -3.7 c0.5 0.8 1.4 1.3 2.5 1.3 c1.5 0 3 -1 3 -3 c0 -3 -3 -4.6 -6 -8.6 z" fill={DARK} stroke="none" />
    </g>
  ),
  'maze-rush': () => (
    <g>
      <path d="M8 8 H56 V56 H8 Z M8 22 H24 M40 8 V24 H48 M56 38 H40 V46 M24 56 V40 H16" stroke={RED} />
      <circle cx="32" cy="32" r="11" fill={DARK} stroke={GOLD} />
      <circle cx="32" cy="32" r="7.5" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
      <circle cx="32" cy="32" r="4" fill={GOLD} stroke="none" />
      <circle cx="32" cy="32" r="1.2" fill={DARK} stroke="none" />
      <path d="M47 14 v-0.5 M48 30 c0 2 -1.6 3 -3 3 M18 31 v-6 l4 -1" stroke={GOLD} strokeWidth="2.4" />
    </g>
  ),
  'block-district': () => (
    <g>
      <rect x="8" y="34" width="14" height="22" rx="2" fill={RED} stroke="#5a0010" strokeWidth="1.6" />
      <rect x="25" y="20" width="14" height="36" rx="2" fill={GOLD} stroke="#6b4a12" strokeWidth="1.6" />
      <rect x="42" y="30" width="14" height="26" rx="2" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
      {pips([[12, 40], [18, 40], [12, 47], [18, 47], [29, 26], [35, 26], [29, 33], [35, 33], [29, 40], [35, 40], [46, 36], [52, 36], [46, 43], [52, 43]], 1.5, '#fff3c4')}
      <path d="M30 6 l-4 7 h5 l-3 6" stroke={GOLD} strokeWidth="2.4" />
    </g>
  ),
  'dice-district': () => (
    <g>
      <g transform="rotate(-14 22 40)">
        <rect x="8" y="26" width="28" height="28" rx="6" fill={RED} stroke="#5a0010" strokeWidth="1.6" />
        {pips([[15, 33], [29, 33], [22, 40], [15, 47], [29, 47]])}
      </g>
      <g transform="rotate(16 42 24)">
        <rect x="28" y="10" width="28" height="28" rx="6" fill={RED} stroke="#5a0010" strokeWidth="1.6" />
        {pips([[35, 17], [49, 31], [42, 24]])}
      </g>
    </g>
  ),
  'quick-play': () => (
    <g>
      <circle cx="30" cy="36" r="19" fill={DARK} />
      <path d="M26 8 h8 M30 8 v9 M46 16 l3 -3" />
      <path d="M30 36 l7 -9" />
      <path d="M48 26 l-7 11 h7 l-6 12" stroke={RED} strokeWidth="3.4" />
    </g>
  ),
  'pick-your-poison': () => (
    <g>
      <rect x="8" y="14" width="22" height="36" rx="6" fill={DARK} />
      <rect x="34" y="14" width="22" height="36" rx="6" fill={RED} stroke="#5a0010" />
      <path d="M14 40 l5 -16 l5 16 M16 35 h6" />
      <path d="M41 24 v16 h4 a4 4 0 0 0 0 -8 h-4 m0 0 h3 a4 4 0 0 0 0 -8 h-3" stroke="#fff" strokeWidth="2.6" />
    </g>
  ),
  'hot-seat': () => (
    <g>
      <path d="M32 6 C36 16 46 20 46 34 a14 14 0 0 1 -28 0 C18 26 24 22 26 14 C28 20 31 22 32 22 C33 16 31 11 32 6 Z" fill={RED} stroke="#5a0010" strokeWidth="1.6" />
      <path d="M22 52 h20 M24 52 v6 M40 52 v6" />
      <path d="M32 26 c3 4 6 6 6 11 a6 6 0 0 1 -12 0 c0 -4 3 -6 6 -11 z" fill="#ffd27a" stroke="none" />
    </g>
  ),
  'word-rush': () => (
    <g>
      <rect x="6" y="20" width="24" height="26" rx="5" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" transform="rotate(-8 18 33)" />
      <rect x="34" y="16" width="24" height="26" rx="5" fill={RED} stroke="#5a0010" strokeWidth="1.6" transform="rotate(8 46 29)" />
      <path d="M13 40 l5 -14 l5 14 M15 35 h6" stroke="#1b120f" strokeWidth="2.6" transform="rotate(-8 18 33)" />
      <path d="M41 22 h10 l-10 14 h10" stroke="#fff" strokeWidth="2.6" transform="rotate(8 46 29)" />
      <path d="M14 54 h36" stroke={GOLD} />
    </g>
  ),
  'memory-mix': () => (
    <g>
      <rect x="8" y="12" width="22" height="30" rx="5" fill={DARK} />
      <rect x="34" y="22" width="22" height="30" rx="5" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
      <path d="M45 30 l6 7 l-6 7 l-6 -7 z" fill={RED} stroke="none" />
      <path d="M14 20 l10 14 M24 20 l-10 14" strokeWidth="2" opacity="0.6" />
    </g>
  ),
  'who-am-i': () => (
    <g>
      <path d="M14 58 C14 46 22 40 32 40 C42 40 50 46 50 58 Z" fill={DARK} />
      <circle cx="32" cy="24" r="13" fill={DARK} />
      <path d="M27.5 20 a4.5 4.5 0 1 1 6.5 4 c-1.3 0.7 -2 1.6 -2 3" stroke={RED} />
      <circle cx="32" cy="31.5" r="1.8" fill={RED} stroke="none" />
    </g>
  ),
  'before-or-after': () => (
    <g>
      <circle cx="32" cy="32" r="22" fill={DARK} />
      <path d="M32 18 V32 L41 38" />
      <path d="M6 32 H12 M8 28 L4 32 L8 36" stroke={RED} />
      <path d="M52 32 H58 M56 28 L60 32 L56 36" stroke={RED} />
    </g>
  ),
  'one-doesnt-belong': () => (
    <g>
      <circle cx="18" cy="18" r="9" fill={DARK} />
      <circle cx="46" cy="18" r="9" fill={DARK} />
      <circle cx="18" cy="46" r="9" fill={DARK} />
      <rect x="37" y="37" width="18" height="18" rx="3" fill={RED} stroke={IVORY} transform="rotate(12 46 46)" />
    </g>
  ),
  'finish-the-phrase': () => (
    <g>
      <path d="M8 14 H56 V42 H28 L16 52 V42 H8 Z" fill={DARK} />
      <path d="M16 28 H30" stroke={IVORY} />
      <path d="M36 32 H48" stroke={RED} strokeDasharray="2 4" />
    </g>
  ),
  fallback: () => <circle cx="32" cy="32" r="20" fill={DARK} />,
}
