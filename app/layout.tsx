import './globals.css'
import type { Metadata } from 'next'
import { Providers } from './providers'

export const metadata: Metadata = {
  title: 'Base Token Factory',
  description: 'Deploy ERC-20 tokens on Base with Builder Code attribution.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/styles.css" />
      </head>
      <body className="min-h-screen bg-blue-100 text-slate-900">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
