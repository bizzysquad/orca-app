import { NextRequest, NextResponse } from 'next/server'
import { requireCrAdmin } from '@/lib/crooked/auth'
import { getCrAdmin } from '@/lib/crooked/db'
import { PRIVATE_BUCKET } from '@/lib/crooked/eventsDb'

export const dynamic = 'force-dynamic'

// Short lived signed link to one uploaded song, for the admin player only.
export async function GET(req: NextRequest) {
  const denied = await requireCrAdmin(req)
  if (denied) return denied
  const path = req.nextUrl.searchParams.get('path') || ''
  if (!/^tracks\/[0-9a-f-]{36}\/[\w-]+\.(mp3|m4a|wav|aac)$/i.test(path)) return NextResponse.json({ error: 'Bad path' }, { status: 400 })
  const download = req.nextUrl.searchParams.get('download')
  const { data, error } = await getCrAdmin()
    .storage.from(PRIVATE_BUCKET)
    .createSignedUrl(path, 60 * 60, download ? { download } : undefined)
  if (error || !data) return NextResponse.json({ error: error?.message || 'File not found' }, { status: 404 })
  return NextResponse.json({ url: data.signedUrl })
}
