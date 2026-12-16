import { useEffect } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { Container } from '@/components/primitives/Container'
import { PixelImage } from '@/components/primitives/PixelImage'
import { Surface } from '@/components/primitives/Surface'
import { Tag } from '@/components/primitives/Tag'
import { Card } from '@/components/ui/card'
import { ItemStats } from '@/features/items/ItemStats'
import { DroppedBy, SoldIn } from '@/features/items/ItemSources'
import { useItem } from '@/hooks/useItems'
import type { ItemService } from '@/services/items'
import type { MobService } from '@/services/mobs'

/** One item's own page: its icon and kind, its stats and needs, and where it comes from (monsters and shops). */
export function ItemPage({ itemId, service, mobs }: { itemId: number; service: ItemService; mobs: MobService }) {
  const state = useItem(service, itemId)
  const item = state.status === 'ready' ? state.data : null
  useEffect(() => { document.title = item ? `${item.name}: items` : 'Items' }, [item])

  return (
    <>
      <SiteHeader />
      <main id="main">
        <PageHeader trail={[{ label: 'Database' }, { label: 'Items', href: '/items' }, { label: item?.name ?? '…' }]} title={item?.name ?? 'Item'}>
          {item ? item.type : undefined}
        </PageHeader>
        <Surface as="section" theme="light" className="py-10">
          <Container className="flex flex-col gap-6">
            {state.status === 'loading' && <p role="status" className="text-muted-foreground">Loading…</p>}
            {state.status === 'failed' && <p role="alert" className="text-destructive">The item could not be loaded. Try again in a moment.</p>}
            {state.status === 'ready' && !item && (
              <p role="alert" className="text-foreground">There is no such item. <a href="/items" className="underline underline-offset-2">Back to all items</a></p>
            )}
            {item && (
              <>
                <div className="flex flex-wrap items-center gap-4">
                  <PixelImage src={service.iconUrl(item.id)} alt={item.name} className="size-20" />
                  {item.cash && <Tag solid>Cash</Tag>}
                  {item.quest && <Tag>Quest item</Tag>}
                  <a href="/items" className="ui ml-auto text-foreground underline underline-offset-2">All items</a>
                </div>
                <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                  <Card className="flex flex-col gap-3 p-4 sm:p-6" aria-labelledby="item-facts">
                    <h2 id="item-facts" className="h3">About</h2>
                    <ItemStats item={item} />
                  </Card>
                  <div className="flex flex-col gap-6">
                    <Card className="flex flex-col gap-3 p-4 sm:p-6" aria-labelledby="item-dropped">
                      <h2 id="item-dropped" className="h3">Dropped by</h2>
                      <DroppedBy item={item} mobs={mobs} />
                      {item.drops.length > 0 && <p className="caption text-muted-foreground">Base chances. The server's drop rate is applied on top.</p>}
                    </Card>
                    <Card className="flex flex-col gap-3 p-4 sm:p-6" aria-labelledby="item-sold">
                      <h2 id="item-sold" className="h3">Sold in</h2>
                      <SoldIn item={item} service={service} />
                    </Card>
                  </div>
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
