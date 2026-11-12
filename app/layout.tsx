import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '@fontsource-variable/figtree/wght.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@/styles/tokens.css'
import '@/styles/base.css'
import '@/styles/screens.css'
import '@/styles/results.css'
import '@/styles/projects.css'
import '@/styles/pv-marks.css'
import '@/styles/pv-card.css'
import '@/styles/pv-shell.css'
import '@/styles/tickets.css'
import { Providers } from '@/components/providers'

export const metadata: Metadata = { title: 'Content QA' }

/** Theme before first paint: the reviewer's pick, else the OS setting. */
const THEME = `;(function () {
  var t = null
  try {
    t = localStorage.getItem('cqa-theme')
  } catch (e) {}
  if (t !== 'light' && t !== 'dark') {
    try {
      t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    } catch (e) {
      t = 'light'
    }
  }
  document.documentElement.dataset.theme = t
})()`

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
