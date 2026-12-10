'use client'

import { useState } from 'react'
import { Check, Download, Link2, QrCode, Share2 } from 'lucide-react'

// Copy link, native share sheet, and a downloadable QR code for flyers.
export default function ShareBar({ path, name }: { path: string; name: string }) {
  const [copied, setCopied] = useState(false)
  const [qr, setQr] = useState<string | null>(null)
  const url = () => `${window.location.origin}${path}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(url())
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      window.prompt('Copy this link', url())
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: name, url: url() })
      } catch {}
    } else copy()
  }

  async function showQr() {
    if (qr) return setQr(null)
    const QR = await import('qrcode')
    setQr(await QR.toDataURL(url(), { width: 720, margin: 2, color: { dark: '#141210', light: '#FFF9EE' } }))
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={share} className="cr-btn cr-btn-paper cr-btn-sm"><Share2 size={14} strokeWidth={3} /> Share</button>
        <button type="button" onClick={copy} className="cr-btn cr-btn-paper cr-btn-sm">{copied ? <Check size={14} strokeWidth={3} /> : <Link2 size={14} strokeWidth={3} />} {copied ? 'Copied' : 'Copy link'}</button>
        <button type="button" onClick={showQr} className="cr-btn cr-btn-paper cr-btn-sm"><QrCode size={14} strokeWidth={3} /> QR code</button>
      </div>
      {qr && (
        <div className="mt-3 inline-flex flex-col items-center gap-2 cr-card-flat p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`QR code for ${name}`} className="w-44 h-44" />
          <a href={qr} download={`${name.replace(/[^\w]+/g, '-').toLowerCase()}-qr.png`} className="text-xs font-black uppercase text-[var(--cr-red)] inline-flex items-center gap-1">
            <Download size={13} /> Download PNG
          </a>
        </div>
      )}
    </div>
  )
}
