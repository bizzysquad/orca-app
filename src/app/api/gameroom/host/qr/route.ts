import { NextRequest, NextResponse } from 'next/server'
import QRCode from 'qrcode'
import { requireHost } from '@/lib/gameroom/hostAuth'
import { json } from '@/lib/gameroom/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Host only: PNG QR code for an event's guest link, sized for printing.
// GET ?slug=<slug>[&download=1]

export async function GET(req: NextRequest) {
  const denied = await requireHost(req)
  if (denied) return denied
  const slug = (req.nextUrl.searchParams.get('slug') || '').toLowerCase()
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return json({ error: 'Pick an event' }, 400)
  const url = `${req.nextUrl.origin}/gameroom/e/${slug}`
  const png = await QRCode.toBuffer(url, { type: 'png', width: 1024, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0b0a0fff', light: '#ffffffff' } })
  const headers: Record<string, string> = { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' }
  if (req.nextUrl.searchParams.get('download')) headers['Content-Disposition'] = `attachment; filename="gameroom-${slug}-qr.png"`
  return new NextResponse(new Uint8Array(png), { headers })
}
