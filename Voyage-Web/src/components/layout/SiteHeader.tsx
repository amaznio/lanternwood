import { navigation } from '@/content/home'
import { PlayButton } from '@/components/primitives/PlayButton'
import { Container } from '@/components/primitives/Container'
import { Surface } from '@/components/primitives/Surface'
import { AccountMenu } from '@/features/account/AccountMenu'
import { Brand } from './Brand'
import { MainNav } from './MainNav'

export function SiteHeader() {
  return (
    <Surface as="header" className="border-b border-border">
      <Container className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-3.5">
        <Brand />
        <MainNav entries={navigation} />
        <div className="flex items-center gap-3">
          <AccountMenu />
          <PlayButton size="sm" />
        </div>
      </Container>
    </Surface>
  )
}
