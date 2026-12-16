'use client'

// Multiplayer page: type a code to join a table, or grab a seat at an open one.

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { CODE_CHARS, CODE_LENGTH } from '@/lib/gameroom/rooms/core'

interface Table { code: string; game: string; name: string; players: number; max: number; host: string }

export function JoinBox() {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [tables, setTables] = useState<Table[] | null>(null)

  const load = async () => {
    try {
      const res = await fetch('/api/gameroom/rooms', { cache: 'no-store' })
      const j = await res.json()
      setTables(res.ok ? j.tables || [] : [])
    } catch { setTables([]) }
  }
  useEffect(() => {
    void load()
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load() }, 15000)
    return () => clearInterval(t)
  }, [])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (c.length !== CODE_LENGTH || !c.split('').every(ch => CODE_CHARS.includes(ch))) return setError(`Codes are ${CODE_LENGTH} letters and numbers`)
    router.push(`/gameroom/room/${c}`)
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <form className="gr-card gr-card-pad grid gap-3" onSubmit={submit}>
        <p className="font-bold">Got a code?</p>
        <div className="flex gap-2">
          <input className="gr-input gr-num uppercase" style={{ letterSpacing: '0.2em', fontWeight: 800 }} value={code} maxLength={8} placeholder="ABC23" aria-label="Table code"
            onChange={e => { setCode(e.target.value.toUpperCase()); setError('') }} autoCapitalize="characters" autoComplete="off" spellCheck={false} />
          <button type="submit" className="gr-btn gr-btn-go flex-none">Join</button>
        </div>
        {error && <p className="gr-error" role="alert">{error}</p>}
      </form>
      <div className="gr-card gr-card-pad grid gap-3 content-start">
        <div className="flex items-center justify-between">
          <p className="font-bold">Open tables</p>
          <button type="button" className="gr-iconbtn" style={{ width: 36, height: 36 }} aria-label="Refresh open tables" onClick={() => void load()}><RefreshCw size={15} /></button>
        </div>
        {tables === null ? <p className="gr-muted text-sm">Looking...</p>
          : tables.length === 0 ? <p className="gr-muted text-sm">No open tables right now. Open one below and set it to Open table.</p>
          : (
            <div className="grid gap-2">
              {tables.slice(0, 8).map(t => (
                <Link key={t.code} href={`/gameroom/room/${t.code}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2" style={{ background: 'var(--gr-raise)' }}>
                  <span className="grid min-w-0"><span className="font-bold truncate">{t.name}</span><span className="text-xs gr-muted truncate">{t.host}&apos;s table</span></span>
                  <span className="gr-num text-sm font-black flex-none">{t.players}/{t.max}</span>
                </Link>
              ))}
            </div>
          )}
      </div>
    </div>
  )
}
