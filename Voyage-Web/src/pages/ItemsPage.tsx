import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { Container } from '@/components/primitives/Container'
import { Surface } from '@/components/primitives/Surface'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ItemFilterBar } from '@/features/items/ItemFilterBar'
import { filterItems, NO_ITEM_FILTERS, sortItems, typesOf, type ItemFilters, type ItemSort, type ItemSortKey } from '@/features/items/itemFilter'
import { ItemTable } from '@/features/items/ItemTable'
import { useItemList } from '@/hooks/useItems'
import type { ItemService } from '@/services/items'

/** The items come this many at a time. */
const PAGE = 50

/** The item database: every item, with where it comes from; each links to its own page, with its stats. */
export function ItemsPage({ service }: { service: ItemService }) {
  const list = useItemList(service)
  const [filters, setFilters] = useState<ItemFilters>(NO_ITEM_FILTERS)
  const [sort, setSort] = useState<ItemSort>({ key: 'name', direction: 'asc' })
  const [shown, setShown] = useState(PAGE)

  const matches = useMemo(() => (list.status === 'ready' ? sortItems(filterItems(list.data, filters), sort) : []), [list, filters, sort])
  const types = useMemo(() => (list.status === 'ready' ? typesOf(list.data, filters.kind) : []), [list, filters.kind])
  useEffect(() => { document.title = 'Items' }, [])
  useEffect(() => setShown(PAGE), [filters, sort])

  const sortBy = (key: ItemSortKey) => setSort((s) => (s.key === key ? { key, direction: s.direction === 'asc' ? 'desc' : 'asc' } : { key, direction: 'asc' }))

  return (
    <>
      <SiteHeader />
      <main id="main">
        <PageHeader trail={[{ label: 'Database' }, { label: 'Items' }]} title="Items">
          Every item in the game, and where to get it. Pick one for its stats, the monsters that drop it and the shops that sell it.
        </PageHeader>
        <Surface as="section" theme="light" className="py-10">
          <Container className="flex flex-col gap-6">
            <ItemFilterBar filters={filters} types={types} onChange={setFilters} />
            {list.status === 'loading' && <p role="status" className="text-muted-foreground">Loading the items…</p>}
            {list.status === 'failed' && <p role="alert" className="text-destructive">The items could not be loaded. Try again in a moment.</p>}
            {list.status === 'ready' && (
              <>
                <p role="status" className="ui text-foreground">{matches.length === list.data.length ? `${matches.length} items` : `${matches.length} of ${list.data.length} items`}</p>
                <Card className="p-2">
                  {matches.length === 0
                    ? <p className="p-6 text-muted-foreground">No item matches. Loosen a filter.</p>
                    : <ItemTable items={matches.slice(0, shown)} service={service} sort={sort} onSort={sortBy} />}
                  {matches.length > shown && (
                    <div className="flex justify-center p-4"><Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, matches.length - shown)} more</Button></div>
                  )}
                </Card>
              </>
            )}
          </Container>
        </Surface>
      </main>
      <SiteFooter />
    </>
  )
}
