'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Shell } from '../../_components/Shell'

export default function HostLogin() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/gameroom/host/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Could not sign in')
      router.replace('/gameroom/host')
    } catch (err: any) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Shell focus>
      <form className="gr-narrow pt-14 grid gap-5" onSubmit={submit}>
        <div>
          <p className="gr-eyebrow">Host controls</p>
          <h1 className="gr-marquee mt-2" style={{ fontSize: 40 }}>DJ sign in</h1>
        </div>
        <div className="gr-field">
          <label className="gr-label" htmlFor="gr-pass">Password</label>
          <input id="gr-pass" type="password" className="gr-input" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" autoFocus />
        </div>
        {error && <p className="gr-error" role="alert">{error}</p>}
        <button type="submit" className="gr-btn gr-btn-go gr-btn-block" disabled={busy || !password}>{busy ? 'Signing in...' : 'Sign in'}</button>
      </form>
    </Shell>
  )
}
