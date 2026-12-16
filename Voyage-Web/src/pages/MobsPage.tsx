import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { Container } from '@/components/primitives/Container'
import { Surface } from '@/components/primitives/Surface'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { MobFilterBar } from '@/features/mobs/MobFilterBar'
import { filterMobs, NO_FILTERS, sortMobs, type MobFilters, type Sort, type SortKey } from '@/features/mobs/mobFilter'
import { MobTable } from '@/features/mobs/MobTable'
import { useMobList } from '@/hooks/useMobs'
import type { MobService } from '@/services/mobs'

/** The monsters come this many at a time. */
const PAGE = 50

/** The monster database: every monster with where it is; each links to its own page, with its drops. */
export function MobsPage({ service }: { service: MobService }) {
  const list = useMobList(service)
  const [filters, setFilters] = useState<MobFilters>(NO_FILTERS)
  const [sort, setSort] = useState<Sort>({ key: 'level', direction: 'asc' })
  const [shown, setShown] = useState(PAGE)

  const matches = useMemo(() => (list.status === 'ready' ? sortMobs(filterMobs(list.data, filters), sort) : []), [list, filters, sort])
  useEffect(() => { document.title = 'Mobs' }, [])
  useEffect(() => setShown(PAGE), [filters, sort])

  const sortBy = (key: SortKey) => setSort((s) => (s.key === key ? { key, direction: s.direction === 'asc' ? 'desc' : 'asc' } : { key, direction: 'asc' }))

  return (
    <>
      <SiteHeader />
      <main id="main">
        <PageHeader trail={[{ label: 'Database' }, { label: 'Mobs' }]} title="Mobs">
          Every monster in the world: its level and the maps it lives on, with how many of it each has. Pick one for what it drops.
        </PageHeader>
        <Surface as="section" theme="light" className="py-10">
          <Container className="flex flex-col gap-6">
            <MobFilterBar filters={filters} onChange={setFilters} />
            {list.status === 'loading' && <p role="status" className="text-muted-foreground">Loading the monsters…</p>}
            {list.status === 'failed' && <p role="alert" className="text-destructive">The monsters could not be loaded. Try again in a moment.</p>}
            {list.status === 'ready' && (
              <>
                <p role="status" className="ui text-foreground">{matches.length === list.data.length ? `${matches.length} monsters` : `${matches.length} of ${list.data.length} monsters`}</p>
                <Card className="p-2">
                  {matches.length === 0
                    ? <p className="p-6 text-muted-foreground">No monster matches. Loosen a filter.</p>
                    : <MobTable mobs={matches.slice(0, shown)} service={service} sort={sort} onSort={sortBy} />}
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
