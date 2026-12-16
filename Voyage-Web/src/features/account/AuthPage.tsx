import { useEffect, type ReactNode } from 'react'
import { site } from '@/config/site.config'
import { Card } from '@/components/ui/card'
import { Container } from '@/components/primitives/Container'
import { Surface } from '@/components/primitives/Surface'
import { Brand } from '@/components/layout/Brand'
import { useAccount } from '@/hooks/useAccount'

interface AuthPageProps {
  title: string
  lede: string
  children: ReactNode
  /** The way to the other form, such as "New here? Make an ID". */
  alternative: ReactNode
}

/** The frame of the sign-in and register pages: the brand, a paper card with the form, and the way to the other page. */
export function AuthPage({ title, lede, children, alternative }: AuthPageProps) {
  const { session } = useAccount()
  // someone already signed in has no use for these pages
  useEffect(() => { if (session.in) window.location.replace('/') }, [session])

  return (
    <Surface className="min-h-dvh">
      <Container className="flex flex-col gap-10 py-6">
        <header className="flex items-center justify-between"><Brand href="/" /></header>
        <main className="mx-auto flex w-full max-w-md flex-col gap-6 pb-16">
          <Card theme="light" className="flex flex-col gap-6 p-6 sm:p-8">
            <div className="flex flex-col gap-2">
              <h1 className="h1">{title}</h1>
              <p className="body-paper text-muted-foreground">{lede}</p>
            </div>
            {children}
          </Card>
          <p className="body text-center text-foreground">{alternative}</p>
          <p className="caption text-center text-muted-foreground">Your {site.name} ID is the one you use in the game.</p>
        </main>
      </Container>
    </Surface>
  )
}
