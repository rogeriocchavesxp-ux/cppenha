import type { Metadata } from 'next'
import { Cinzel, Inter, Cormorant_Garamond } from 'next/font/google'
import './globals.css'

const cinzel = Cinzel({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-display',
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-title',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Colégio Presbiteriano da Penha',
  description: 'Sistema de Gestão Escolar — Educação Clássica Cristã',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${cinzel.variable} ${inter.variable} ${cormorant.variable}`}>
      <body>
        {children}
      </body>
    </html>
  )
}
