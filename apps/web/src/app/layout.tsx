import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Propulse — Audit & proposition de refonte',
  description: 'Analysez un site, générez une proposition de refonte en quelques minutes.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-slate-50">
        {children}
      </body>
    </html>
  )
}
