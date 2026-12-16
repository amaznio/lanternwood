import { navigation } from '@/content/home'
import { PlayButton } from '@/components/primitives/PlayButton'
import { Container } from '@/components/primitives/Container'
import { Surface } from '@/components/primitives/Surface'
import { AccountMenu } from '@/features/account/AccountMenu'
import { Brand } from './Brand'
import { MainNav } from './MainNav'
import { MobileNav } from './MobileNav'

/** The top of every page: the brand, the navigation (in a panel on a narrow screen), the account and Play. */
export function SiteHeader() {
  return (
    <Surface as="header" className="sticky top-0 z-30 border-b border-border">
      <Container className="flex items-center justify-between gap-x-6 py-3.5 2xl:gap-x-8">
        <div className="shrink-0"><Brand href="/" /></div>
        <MainNav entries={navigation} className="min-w-0 max-xl:hidden" />
        <div className="ml-6 flex shrink-0 items-center gap-3">
          <div className="max-xl:hidden"><AccountMenu /></div>
          <PlayButton size="sm" />
          <div className="xl:hidden"><MobileNav entries={navigation} /></div>
        </div>
      </Container>
    </Surface>
  )
}
