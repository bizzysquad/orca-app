import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getCrAdmin } from '@/lib/crooked/db'
import { REG_LIMITS, registrationWindow, TRACK_EXT } from '@/lib/crooked/events'
import { getEventBySlug, PRIVATE_BUCKET } from '@/lib/crooked/eventsDb'

export const dynamic = 'force-dynamic'

// Hands an applicant a one time signed upload URL for an MP3. Files go
// straight from the browser into the PRIVATE bucket (Vercel caps request
// bodies at 4.5 MB) under tracks/<eventId>/, and the register API only
// accepts track paths from that folder. Nothing here can read files back.
let bucketReady = false
async function ensureBucket() {
  if (bucketReady) return
  const admin = getCrAdmin()
  const { data: buckets } = await admin.storage.listBuckets()
  if (!(buckets || []).some((b: any) => b.name === PRIVATE_BUCKET)) {
    const { error } = await admin.storage.createBucket(PRIVATE_BUCKET, { public: false, fileSizeLimit: REG_LIMITS.trackBytes })
    if (error && !/already exists/i.test(error.message)) throw new Error(error.message)
  }
  bucketReady = true
}

export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const { filename, size } = await req.json().catch(() => ({}))
    const name = String(filename || '')
    if (!TRACK_EXT.test(name)) return NextResponse.json({ error: 'Please upload an MP3 (or M4A, WAV, AAC) file' }, { status: 400 })
    if (!(Number(size) > 0) || Number(size) > REG_LIMITS.trackBytes) return NextResponse.json({ error: 'Each song must be under 20 MB' }, { status: 400 })

    const ev = await getEventBySlug(params.slug)
    if (!ev || ev.status === 'draft') return NextResponse.json({ error: 'Event not found' }, { status: 404 })
    const win = registrationWindow(ev, 'artist')
    if (!win.open) return NextResponse.json({ error: win.reason }, { status: 400 })
    if (!ev.data.artistForm.some(f => f.builtin === 'tracks' && f.enabled)) return NextResponse.json({ error: 'Uploads are off for this event' }, { status: 400 })

    await ensureBucket()
    const ext = name.split('.').pop()!.toLowerCase()
    const path = `tracks/${ev.id}/${randomUUID()}.${ext}`
    const { data, error } = await getCrAdmin().storage.from(PRIVATE_BUCKET).createSignedUploadUrl(path)
    if (error || !data) throw new Error(error?.message || 'Could not create upload URL')
    return NextResponse.json({ signedUrl: data.signedUrl, path })
  } catch (err: any) {
    console.error('[cr events upload]', err)
    return NextResponse.json({ error: 'Upload is unavailable right now. You can paste a link to your music instead.' }, { status: 500 })
  }
}
