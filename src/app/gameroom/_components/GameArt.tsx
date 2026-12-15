// Original card artwork for each game, drawn as inline SVG (nothing to download).

const INK = '#0b0a0f'
const PAPER = '#f5f2ea'
const LIME = '#d4ff3a'
const PINK = '#ff5c8a'
const DISPLAY = 'var(--gr-font-display), Impact, sans-serif'

export function GameArt({ id, accent, className }: { id: string; accent: string; className?: string }) {
  return (
    <svg viewBox="0 0 320 200" className={className} role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="200" fill="#16131d" />
      <rect width="320" height="200" fill={accent} opacity="0.08" />
      {ART[id]?.(accent) ?? <text x="160" y="118" textAnchor="middle" fontFamily={DISPLAY} fontSize="40" fill={accent}>?</text>}
    </svg>
  )
}

const ART: Record<string, (a: string) => JSX.Element> = {
  'four-in-a-row': () => {
    const seats: Record<string, string> = { '3-1': LIME, '2-2': LIME, '1-3': LIME, '0-4': LIME, '3-2': PINK, '3-3': PINK, '2-3': PINK, '3-4': LIME, '2-4': PINK, '3-5': PINK, '1-4': PINK }
    return (
      <g>
        <rect x="58" y="34" width="204" height="150" rx="16" fill="#241f30" />
        {Array.from({ length: 4 }).flatMap((_, r) => Array.from({ length: 7 }).map((__, c) => (
          <circle key={`${r}-${c}`} cx={80 + c * 27} cy={58 + r * 34} r="11" fill={seats[`${r}-${c}`] || INK} />
        )))}
        <line x1="107" y1="160" x2="188" y2="58" stroke={PAPER} strokeWidth="4" strokeLinecap="round" opacity="0.85" transform="translate(0 0)" />
        <circle cx="188" cy="18" r="11" fill={LIME} />
        <path d="M188 32 v6" stroke={LIME} strokeWidth="3" strokeLinecap="round" />
      </g>
    )
  },
  'tic-tac-throwdown': () => (
    <g strokeLinecap="round">
      <g stroke={PAPER} strokeWidth="5" opacity="0.5">
        <line x1="130" y1="40" x2="130" y2="170" /><line x1="190" y1="40" x2="190" y2="170" />
        <line x1="90" y1="82" x2="230" y2="82" /><line x1="90" y1="128" x2="230" y2="128" />
      </g>
      <g stroke={PINK} strokeWidth="9">
        <line x1="96" y1="46" x2="122" y2="74" /><line x1="122" y1="46" x2="96" y2="74" />
        <line x1="146" y1="92" x2="174" y2="118" /><line x1="174" y1="92" x2="146" y2="118" />
        <line x1="198" y1="138" x2="224" y2="164" /><line x1="224" y1="138" x2="198" y2="164" />
      </g>
      <circle cx="210" cy="60" r="15" fill="none" stroke={LIME} strokeWidth="8" />
      <circle cx="110" cy="151" r="15" fill="none" stroke={LIME} strokeWidth="8" />
      <line x1="88" y1="38" x2="232" y2="172" stroke={PAPER} strokeWidth="5" />
    </g>
  ),
  spades: (a) => (
    <g>
      <g transform="rotate(-14 130 110)"><rect x="92" y="44" width="78" height="112" rx="10" fill={PAPER} /></g>
      <g transform="rotate(10 190 110)"><rect x="152" y="44" width="78" height="112" rx="10" fill="#efe4cc" /></g>
      <path d="M191 66 C176 86 158 96 163 114 C167 128 184 129 189 118 L183 138 H199 L193 118 C198 129 215 128 219 114 C224 96 206 86 191 66 Z" fill={INK} />
      <text x="114" y="80" fontFamily={DISPLAY} fontSize="22" fill={a} transform="rotate(-14 130 110)">A</text>
    </g>
  ),
  'culture-check': (a) => (
    <g>
      <circle cx="120" cy="104" r="66" fill={INK} />
      {[56, 46, 36].map(r => <circle key={r} cx="120" cy="104" r={r} fill="none" stroke={PAPER} strokeOpacity="0.12" strokeWidth="2" />)}
      <circle cx="120" cy="104" r="18" fill={a} />
      <circle cx="120" cy="104" r="3" fill={INK} />
      <text x="232" y="138" textAnchor="middle" fontFamily={DISPLAY} fontSize="110" fill={a}>?</text>
    </g>
  ),
  'cap-or-facts': () => (
    <g fontFamily={DISPLAY}>
      <rect x="44" y="60" width="112" height="80" rx="40" fill={PINK} />
      <text x="100" y="111" textAnchor="middle" fontSize="28" fill={INK}>CAP</text>
      <rect x="164" y="60" width="122" height="80" rx="40" fill={LIME} />
      <text x="225" y="111" textAnchor="middle" fontSize="26" fill={INK}>FACTS</text>
      <circle cx="160" cy="100" r="22" fill={INK} stroke={PAPER} strokeWidth="3" />
      <text x="160" y="108" textAnchor="middle" fontSize="18" fill={PAPER}>OR</text>
    </g>
  ),
  'table-talk': (a) => (
    <g>
      <path d="M60 50 h130 a16 16 0 0 1 16 16 v46 a16 16 0 0 1 -16 16 h-82 l-26 22 v-22 h-22 a16 16 0 0 1 -16 -16 v-46 a16 16 0 0 1 16 -16 z" fill={a} />
      <path d="M150 92 h100 a16 16 0 0 1 16 16 v40 a16 16 0 0 1 -16 16 h-10 v20 l-24 -20 h-66 a16 16 0 0 1 -16 -16 v-40 a16 16 0 0 1 16 -16 z" fill={PAPER} />
      {[0, 1, 2].map(i => <circle key={i} cx={186 + i * 26} cy="128" r="6" fill={INK} />)}
    </g>
  ),
  'pick-your-poison': () => (
    <g fontFamily={DISPLAY}>
      <rect x="40" y="40" width="112" height="120" rx="18" fill={LIME} />
      <rect x="168" y="40" width="112" height="120" rx="18" fill={PINK} />
      <text x="96" y="120" textAnchor="middle" fontSize="64" fill={INK}>A</text>
      <text x="224" y="120" textAnchor="middle" fontSize="64" fill={INK}>B</text>
    </g>
  ),
  'hot-seat': (a) => (
    <g>
      <circle cx="160" cy="100" r="70" fill="none" stroke={PAPER} strokeOpacity="0.15" strokeWidth="12" />
      <path d="M160 30 A70 70 0 1 1 99 135" fill="none" stroke={a} strokeWidth="12" strokeLinecap="round" />
      <rect x="132" y="70" width="56" height="44" rx="10" fill={PAPER} />
      <rect x="124" y="110" width="72" height="16" rx="8" fill={PAPER} />
      <rect x="132" y="124" width="8" height="30" rx="4" fill={PAPER} />
      <rect x="180" y="124" width="8" height="30" rx="4" fill={PAPER} />
    </g>
  ),
  'word-rush': (a) => (
    <g fontFamily={DISPLAY}>
      {['R', 'U', 'S', 'H'].map((ch, i) => (
        <g key={ch} transform={`translate(${52 + i * 56} ${60 + (i % 2) * 18}) rotate(${i % 2 ? 6 : -6} 24 24)`}>
          <rect width="48" height="52" rx="10" fill={i === 2 ? a : PAPER} />
          <text x="24" y="38" textAnchor="middle" fontSize="28" fill={INK}>{ch}</text>
        </g>
      ))}
    </g>
  ),
  'memory-mix': (a) => (
    <g>
      {Array.from({ length: 8 }).map((_, i) => {
        const x = 52 + (i % 4) * 56
        const y = 42 + Math.floor(i / 4) * 62
        const open = i === 1 || i === 6
        return (
          <g key={i}>
            <rect x={x} y={y} width="46" height="54" rx="10" fill={open ? PAPER : '#2b2637'} stroke={open ? 'none' : a} strokeOpacity="0.5" strokeWidth="2" />
            {open && <path d={`M${x + 23} ${y + 14} l12 13 -12 13 -12 -13 z`} fill={a} />}
          </g>
        )
      })}
    </g>
  ),
}
