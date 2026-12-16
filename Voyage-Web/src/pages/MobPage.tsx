import { useEffect } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { Container } from '@/components/primitives/Container'
import { PixelImage } from '@/components/primitives/PixelImage'
import { Surface } from '@/components/primitives/Surface'
import { Tag } from '@/components/primitives/Tag'
import { Card } from '@/components/ui/card'
import { DropList } from '@/features/mobs/DropList'
import { MapList } from '@/features/mobs/MapList'
import { useMobDrops, useMobList } from '@/hooks/useMobs'
import type { Mob, MobService } from '@/services/mobs'

function Drops({ mob, service }: { mob: Mob; service: MobService }) {
  const drops = useMobDrops(service, mob.id)
  return (
    <Card className="flex flex-col gap-3 p-4 sm:p-6" aria-labelledby="mob-drops">
      <h2 id="mob-drops" className="h3">Drops</h2>
      <DropList drops={drops} service={service} />
      <p className="caption text-muted-foreground">Base chances. The server's drop rate is applied on top.</p>
    </Card>
  )
}

/** One monster's own page: its picture and level, what it drops, and the maps it is on. */
export function MobPage({ mobId, service }: { mobId: number; service: MobService }) {
  const list = useMobList(service)
  const mob = list.status === 'ready' ? list.data.find((m) => m.id === mobId) ?? null : null
  useEffect(() => { document.title = mob ? `${mob.name}: mobs` : 'Mobs' }, [mob])

  return (
    <>
      <SiteHeader />
      <main id="main">
        <PageHeader trail={[{ label: 'Database' }, { label: 'Mobs', href: '/mobs' }, { label: mob?.name ?? '…' }]} title={mob?.name ?? 'Mob'}>
          {mob ? `Level ${mob.level}${mob.boss ? ', a boss' : ''}` : undefined}
        </PageHeader>
        <Surface as="section" theme="light" className="py-10">
          <Container className="flex flex-col gap-6">
            {list.status === 'loading' && <p role="status" className="text-muted-foreground">Loading…</p>}
            {list.status === 'failed' && <p role="alert" className="text-destructive">The monster could not be loaded. Try again in a moment.</p>}
            {list.status === 'ready' && !mob && (
              <p role="alert" className="text-foreground">There is no such monster. <a href="/mobs" className="underline underline-offset-2">Back to all mobs</a></p>
            )}
            {mob && (
              <>
                <div className="flex items-center gap-4">
                  <PixelImage src={service.imageUrl(mob.id)} alt={mob.name} className="size-28" />
                  {mob.boss && <Tag solid>Boss</Tag>}
                  <a href="/mobs" className="ui ml-auto text-foreground underline underline-offset-2">All mobs</a>
                </div>
                <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                  <Drops mob={mob} service={service} />
                  <MapList mob={mob} />
                </div>
              </>
            )}
          </Container>
        </Surface>
      </main>
      <SiteFooter />
    </>
  )
}
