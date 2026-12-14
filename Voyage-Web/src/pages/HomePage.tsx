import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { Features } from '@/features/home/Features'
import { Gameplay } from '@/features/home/Gameplay'
import { Hero } from '@/features/home/Hero'
import { HowToStart } from '@/features/home/HowToStart'
import { ServerInfo } from '@/features/home/ServerInfo'
import { useServerStatus } from '@/hooks/useServerStatus'
import type { ServerStatusService } from '@/services/serverStatus'

/** The homepage: its sections in order. The game's status service is given to it, so it can be a fake in a test. */
export function HomePage({ statusService }: { statusService: ServerStatusService }) {
  const status = useServerStatus(statusService)
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-play focus:p-3 focus:text-(--ink)">Skip to the content</a>
      <SiteHeader />
      <main id="main">
        <Hero status={status} />
        <Features />
        <Gameplay />
        <ServerInfo rates={status.rates} />
        <HowToStart />
      </main>
      <SiteFooter />
    </>
  )
}
