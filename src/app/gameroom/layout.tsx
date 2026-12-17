import type { Metadata, Viewport } from 'next'
import { Anton, Inter, Nunito } from 'next/font/google'
import './gameroom.css'

const display = Anton({ subsets: ['latin'], weight: '400', variable: '--gr-font-display', display: 'swap' })
const body = Inter({ subsets: ['latin'], variable: '--gr-font-body', display: 'swap' })
const head = Nunito({ subsets: ['latin'], weight: ['800', '900'], variable: '--gr-font-head', display: 'swap' })

export const metadata: Metadata = {
  title: 'GameRoom | DJ Maskoff Presents',
  description: 'Good Music. Good People. Good Games. Free party games on your phone at DJ Maskoff events. No app, no account, just a nickname.',
  manifest: '/gameroom/manifest.webmanifest',
  icons: { icon: '/gameroom/icon.svg', apple: '/gameroom/icon.svg' },
  appleWebApp: { capable: true, title: 'GameRoom', statusBarStyle: 'black-translucent' },
  openGraph: {
    title: 'DJ Maskoff Presents: GameRoom',
    description: 'Good Music. Good People. Good Games.',
  },
}

// ORCA's root layout turns zoom off; guests can pinch to zoom here.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: '#0c0a0a',
}

export default function GameRoomLayout({ children }: { children: React.ReactNode }) {
  return <div className={`gr-root ${display.variable} ${body.variable} ${head.variable}`}>{children}</div>
}
