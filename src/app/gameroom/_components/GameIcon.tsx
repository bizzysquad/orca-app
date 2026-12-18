// Original game icons for the GameRoom: cream line work with red and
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
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="0.45" stopColor="#f3e6cf" />
          <stop offset="0.8" stopColor="#cdb994" />
          <stop offset="1" stopColor="#efe0c2" />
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
  'cee-lo': () => (
    <g>
      <rect x="4" y="30" width="20" height="20" rx="4" fill={IVORY} stroke="#7a6a52" strokeWidth="1.4" transform="rotate(-12 14 40)" />
      {pips([[9, 35], [14, 40], [19, 45], [9, 45], [19, 35]], 2, DARK)}
      <rect x="22" y="12" width="20" height="20" rx="4" fill={RED} stroke="#5a0010" strokeWidth="1.4" />
      {pips([[27, 17], [37, 17], [27, 27], [37, 27]], 2)}
      <rect x="40" y="32" width="20" height="20" rx="4" fill={IVORY} stroke="#7a6a52" strokeWidth="1.4" transform="rotate(10 50 42)" />
      {pips([[45, 37], [55, 37], [45, 42], [55, 42], [45, 47], [55, 47]], 2, DARK)}
    </g>
  ),
  craps: () => (
    <g>
      <g transform="rotate(-14 22 40)">
        <rect x="8" y="26" width="28" height="28" rx="6" fill={RED} stroke="#5a0010" strokeWidth="1.6" />
        {pips([[15, 33], [29, 33], [22, 40], [15, 47], [29, 47]])}
      </g>
      <g transform="rotate(16 42 24)">
        <rect x="28" y="10" width="28" height="28" rx="6" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
        {pips([[35, 17], [49, 31]], 2.6, DARK)}
      </g>
    </g>
  ),
  blackjack: () => (
    <g>
      <g transform="rotate(-12 24 34)">
        <rect x="8" y="12" width="28" height="40" rx="4" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
        <text x="13" y="26" fontSize="12" fontWeight="900" fill={DARK} stroke="none" fontFamily="sans-serif">A</text>
        <path d="M22 30 c-3 5 -8 7 -8 11 c0 3 2 5 5 5 c1.5 0 2.5 -1 3 -2 l-1.5 5 h3 l-1.5 -5 c0.5 1 1.5 2 3 2 c3 0 5 -2 5 -5 c0 -4 -5 -6 -8 -11 z" fill={DARK} stroke="none" />
      </g>
      <g transform="rotate(10 42 34)">
        <rect x="28" y="12" width="28" height="40" rx="4" fill={RED} stroke="#5a0010" strokeWidth="1.6" />
        <text x="33" y="26" fontSize="12" fontWeight="900" fill="#fff" stroke="none" fontFamily="sans-serif">K</text>
        <path d="M36 36 l6 -6 l6 6 l-6 6 z" fill="#fff" stroke="none" />
      </g>
    </g>
  ),
  tonk: () => (
    <g>
      <rect x="6" y="18" width="22" height="32" rx="3" fill={IVORY} stroke="#7a6a52" strokeWidth="1.4" transform="rotate(-18 17 34)" />
      <rect x="21" y="12" width="22" height="32" rx="3" fill={IVORY} stroke="#7a6a52" strokeWidth="1.4" />
      <rect x="36" y="18" width="22" height="32" rx="3" fill={RED} stroke="#5a0010" strokeWidth="1.4" transform="rotate(18 47 34)" />
      <text x="25" y="26" fontSize="11" fontWeight="900" fill={DARK} stroke="none" fontFamily="sans-serif">7</text>
      <path d="M14 56 H50" stroke={GOLD} strokeWidth="3" />
    </g>
  ),
  'never-have-i-ever': () => (
    <g>
      <path d="M20 54 c-6 -4 -9 -10 -9 -18 v-8 c0 -2 3 -2 3 0 v8 M14 30 V14 c0 -2.6 4 -2.6 4 0 v14 M18 28 V10 c0 -2.6 4 -2.6 4 0 v18 M22 28 V12 c0 -2.6 4 -2.6 4 0 v18 M26 30 V18 c0 -2.6 4 -2.6 4 0 v18 c0 10 -4 16 -10 18" fill={DARK} />
      <path d="M40 18 h14 M40 28 h14 M40 38 h10" stroke={IVORY} strokeWidth="3" />
      <path d="M42 50 c-2 -2 -4 -3.2 -4 -5 c0 -1.2 1 -2 2 -2 c0.8 0 1.6 0.4 2 1.2 c0.4 -0.8 1.2 -1.2 2 -1.2 c1 0 2 0.8 2 2 c0 1.8 -2 3 -4 5 z" fill={RED} stroke="none" />
      <path d="M52 50 c-2 -2 -4 -3.2 -4 -5 c0 -1.2 1 -2 2 -2 c0.8 0 1.6 0.4 2 1.2 c0.4 -0.8 1.2 -1.2 2 -1.2 c1 0 2 0.8 2 2 c0 1.8 -2 3 -4 5 z" fill="none" stroke={RED} strokeWidth="1.6" />
    </g>
  ),
  'truth-or-dare': () => (
    <g>
      <g transform="rotate(-12 22 34)">
        <rect x="8" y="16" width="26" height="36" rx="5" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
        <path d="M14 26 h14 M21 26 v18" stroke={DARK} strokeWidth="3.4" />
      </g>
      <g transform="rotate(12 42 30)">
        <rect x="30" y="12" width="26" height="36" rx="5" fill={RED} stroke="#5a0010" strokeWidth="1.6" />
        <path d="M37 21 v18 h4 c6 0 9 -4 9 -9 s-3 -9 -9 -9 z" stroke="#fff3c4" strokeWidth="3" />
      </g>
    </g>
  ),
  'most-likely-to': () => (
    <g>
      <path d="M20 22 l4 -10 l8 7 l8 -7 l4 10 z" fill={GOLD} stroke="#6b4a12" strokeWidth="1.6" />
      <circle cx="32" cy="34" r="8" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
      <path d="M16 58 c0 -10 7 -15 16 -15 s16 5 16 15" fill={DARK} />
      <path d="M6 40 h8 M58 40 h-8 M10 30 l6 4 M54 30 l-6 4" stroke={RED} strokeWidth="2.6" />
    </g>
  ),
  'red-flag-green-flag': () => (
    <g>
      <path d="M14 56 V8" />
      <path d="M14 10 c8 -4 14 4 24 0 v16 c-10 4 -16 -4 -24 0 z" fill={RED} stroke="#5a0010" strokeWidth="1.6" />
      <path d="M38 56 V26" />
      <path d="M38 28 c6 -3 10 3 18 0 v13 c-8 3 -12 -3 -18 0 z" fill="url(#gr-g-green)" stroke="#0b5a2a" strokeWidth="1.6" />
    </g>
  ),
  'how-well-do-you-know-me': () => (
    <g>
      <circle cx="26" cy="24" r="12" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
      <path d="M6 58 c0 -12 9 -19 20 -19 s20 7 20 19" fill={DARK} />
      <circle cx="47" cy="17" r="11" fill={RED} stroke="#5a0010" strokeWidth="1.6" />
      <path d="M43.5 14 c0 -2.4 1.6 -3.8 3.6 -3.8 s3.6 1.4 3.6 3.4 c0 2.6 -3.4 3 -3.4 5.4" stroke="#fff3c4" strokeWidth="2.4" />
      <circle cx="47.2" cy="23" r="1.5" fill="#fff3c4" stroke="none" />
    </g>
  ),
  'this-or-that': () => (
    <g>
      <circle cx="18" cy="32" r="12" fill={DARK} />
      <circle cx="46" cy="32" r="12" fill={RED} stroke="#5a0010" />
      <path d="M33 14 l-5 15 h8 l-5 15" stroke={GOLD} strokeWidth="3.4" />
      <path d="M14 32 h8 M42 28 l4 4 l-4 4" stroke={IVORY} strokeWidth="2.6" />
    </g>
  ),
  'couples-compatibility': () => (
    <g>
      <path d="M24 50 c-8 -7 -16 -12 -16 -21 c0 -5 4 -9 9 -9 c3 0 5.6 1.6 7 4 c1.4 -2.4 4 -4 7 -4 c5 0 9 4 9 9 c0 9 -8 14 -16 21 z" fill={RED} stroke="#5a0010" strokeWidth="1.6" />
      <path d="M40 54 c-8 -7 -16 -12 -16 -21 c0 -5 4 -9 9 -9 c3 0 5.6 1.6 7 4 c1.4 -2.4 4 -4 7 -4 c5 0 9 4 9 9 c0 9 -8 14 -16 21 z" fill="none" stroke={GOLD} />
      <path d="M50 10 v6 M47 13 h6 M12 52 v4 M10 54 h4" stroke={GOLD} strokeWidth="2.2" />
    </g>
  ),
  'unpopular-opinions': () => (
    <g>
      <rect x="22" y="8" width="16" height="28" rx="8" fill={DARK} />
      <path d="M26 16 h8 M26 22 h8 M26 28 h8" stroke="rgba(244,192,90,0.55)" strokeWidth="1.6" />
      <path d="M16 30 c0 9 6 14 14 14 s14 -5 14 -14 M30 44 v10 M22 56 h16" />
      <path d="M50 22 c4 -4 2 -10 -1 -12 c0 3 -2 5 -4 6 c-3 2 -4 5 -2 8 c1 1.6 4 1.6 7 -2 z" fill={RED} stroke="#5a0010" strokeWidth="1.4" />
    </g>
  ),
  'two-truths-and-a-lie': () => (
    <g>
      <rect x="8" y="10" width="48" height="12" rx="4" fill={DARK} />
      <rect x="8" y="26" width="48" height="12" rx="4" fill={DARK} />
      <rect x="8" y="42" width="48" height="12" rx="4" fill={RED} stroke="#5a0010" />
      <path d="M13 16 l3 3 l5 -6 M13 32 l3 3 l5 -6" stroke="url(#gr-g-green)" strokeWidth="2.8" />
      <path d="M14 45 l6 6 M20 45 l-6 6" stroke="#fff3c4" strokeWidth="2.6" />
      <path d="M27 16 h22 M27 32 h18 M27 48 h22" stroke="rgba(255,243,196,0.55)" strokeWidth="2" />
    </g>
  ),
  'finish-the-story': () => (
    <g>
      <path d="M32 18 c-6 -5 -14 -6 -24 -4 v36 c10 -2 18 -1 24 4 c6 -5 14 -6 24 -4 V14 c-10 -2 -18 -1 -24 4 z" fill={IVORY} stroke="#7a6a52" strokeWidth="1.6" />
      <path d="M32 18 v36" stroke="#7a6a52" strokeWidth="1.6" />
      <path d="M13 24 h13 M13 30 h13 M13 36 h9 M38 24 h13 M38 30 h8" stroke="rgba(27,18,15,0.45)" strokeWidth="1.8" />
      <path d="M58 30 l-14 18 l-4 2 l1 -4 l14 -18 z" fill={RED} stroke="#5a0010" strokeWidth="1.4" />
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
