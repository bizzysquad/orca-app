import { NextRequest, NextResponse } from 'next/server'
import { sendDueReminders } from '@/lib/crooked/eventsDb'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Daily Vercel cron (see vercel.json). Vercel sends "Authorization: Bearer
// $CRON_SECRET" when CRON_SECRET is set, so require it then. Without it the
// call is still harmless: each approved applicant gets at most one reminder
// per event, and only inside that event's reminder window.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const report = await sendDueReminders(req.nextUrl.origin)
    return NextResponse.json({ ok: true, report })
  } catch (err: any) {
    console.error('[cr events reminders]', err)
    return NextResponse.json({ error: err.message || 'Failed' }, { status: 500 })
  }
}
