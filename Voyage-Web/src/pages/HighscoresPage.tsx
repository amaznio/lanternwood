import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { Container } from '@/components/primitives/Container'
import { FormField } from '@/components/primitives/FormField'
import { Pick } from '@/components/primitives/Pick'
import { Surface } from '@/components/primitives/Surface'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { filterRanked, jobsOf, NO_RANK_FILTERS, type RankFilters } from '@/features/highscores/rankFilter'
import { RankTable } from '@/features/highscores/RankTable'
import { useRankings } from '@/hooks/useRankings'
import type { AvatarDrawer } from '@/services/avatar'
import type { RankingService } from '@/services/rankings'

/** The characters come this many at a time. */
const PAGE = 50

const noun = (n: number) => (n === 1 ? 'character' : 'characters')

/** The high scores: every character, the highest level first (then the most experience). */
export function HighscoresPage({ service, draw }: { service: RankingService; draw?: AvatarDrawer }) {
  const list = useRankings(service)
  const [filters, setFilters] = useState<RankFilters>(NO_RANK_FILTERS)
  const [shown, setShown] = useState(PAGE)

  const matches = useMemo(() => (list.status === 'ready' ? filterRanked(list.data, filters) : []), [list, filters])
  const jobs = useMemo(() => (list.status === 'ready' ? jobsOf(list.data) : []), [list])
  useEffect(() => { document.title = 'Highscores' }, [])
  useEffect(() => setShown(PAGE), [filters])

  return (
    <>
      <SiteHeader />
      <main id="main">
        <PageHeader trail={[{ label: 'Community' }, { label: 'Highscores' }]} title="Highscores">
          Every character on the server, the highest level first. Ties go to whoever has the most experience.
        </PageHeader>
        <Surface as="section" theme="light" className="py-10">
          <Container className="flex flex-col gap-6">
            <form role="search" aria-label="Characters" onSubmit={(e) => e.preventDefault()} className="grid gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] sm:items-end">
              <FormField label="Name" type="search" placeholder="Search characters" value={filters.query} onChange={(e) => setFilters({ ...filters, query: e.target.value })} />
              <Pick label="Job" value={filters.job} onChange={(job) => setFilters({ ...filters, job })} options={[['', 'All jobs'], ...jobs.map((j): [string, string] => [j, j])]} />
            </form>
            {list.status === 'loading' && <p role="status" className="text-muted-foreground">Loading the highscores…</p>}
            {list.status === 'failed' && <p role="alert" className="text-destructive">The highscores could not be loaded. Try again in a moment.</p>}
            {list.status === 'ready' && (
              <>
                <p role="status" className="ui text-foreground">{matches.length === list.data.length ? `${matches.length} ${noun(matches.length)}` : `${matches.length} of ${list.data.length} characters`}</p>
                <Card className="p-2">
                  {matches.length === 0
                    ? <p className="p-6 text-muted-foreground">{list.data.length === 0 ? 'No one has played yet. Be the first.' : 'No character matches. Loosen a filter.'}</p>
                    : <RankTable characters={matches.slice(0, shown)} draw={draw} />}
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
