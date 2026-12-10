import type { Metadata } from 'next'
import RegisterPage from '../../_components/RegisterPage'
import { loadPublicEvent } from '../../_components/loadEvent'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const found = await loadPublicEvent(params.slug)
  if (!found) return { title: 'Event not found | Crooked Rumor' }
  return {
    title: `Apply to perform: ${found.ev.name} | Crooked Rumor`,
    robots: found.ev.visibility === 'private' ? { index: false } : undefined,
    openGraph: { title: `Apply to perform at ${found.ev.name}`, images: [found.ev.data.flyerUrl || '/crookedrumors/badge.webp'] },
  }
}

export default function ApplyPage({ params }: { params: { slug: string } }) {
  return <RegisterPage slug={params.slug} kind="artist" />
}
