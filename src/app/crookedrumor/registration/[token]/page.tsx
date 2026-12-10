import type { Metadata } from 'next'
import { loadSite, toPublicSite } from '@/lib/crooked/db'
import SiteHeader from '../../_components/SiteHeader'
import RegistrationStatus from './RegistrationStatus'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Your registration | Crooked Rumor', robots: { index: false } }

export default async function RegistrationPage({ params }: { params: { token: string } }) {
  const { site } = await loadSite()
  const s = toPublicSite(site).settings
  return (
    <>
      <SiteHeader wordmarkUrl={s.logoWordmarkUrl} announcement={s.announcement} />
      <section className="cr-grain">
        <div className="mx-auto max-w-2xl px-4 pt-8 pb-16 md:pt-12">
          <RegistrationStatus token={params.token} contactEmail={s.contactEmail} />
        </div>
      </section>
    </>
  )
}
