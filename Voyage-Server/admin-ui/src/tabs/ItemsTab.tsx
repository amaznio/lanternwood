/**
 * Items: every item the game has, with a search (by name or id) and a kind filter, one page at a time. Give puts an
 * item in the inventory of a character who is in the game, as the in-game !item command does.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pick, type Option } from '@/components/pick'
import { api } from '@/lib/api'
import type { TabProps } from '@/App'

const SIZE = 50
const KINDS: Option[] = [['', 'All items'], ['equip', 'Equip'], ['deco', 'Deco (cash equips)'], ['use', 'Use'], ['setup', 'Set-up'], ['etc', 'Etc'], ['cash', 'Cash']]
const KIND_OF: Record<number, string> = { 1: 'Equip', 2: 'Use', 3: 'Set-up', 4: 'Etc', 5: 'Cash' }
const JOBS: Option[] = [['', 'All jobs'], ['warrior', 'Warrior'], ['magician', 'Magician'], ['bowman', 'Bowman'], ['thief', 'Thief'], ['pirate', 'Pirate'], ['any', 'Any job']]
const JOB_BITS: [number, string][] = [[1, 'Warrior'], [2, 'Magician'], [4, 'Bowman'], [8, 'Thief'], [16, 'Pirate']]
/** The jobs an item is for, from the bits the game keeps (none set: every job). */
const jobsOf = (bits: number) => (bits <= 0 ? '' : JOB_BITS.filter(([b]) => bits & b).map(([, n]) => n).join(', '))
const NAME = 'voyage-admin-give-to'

type Item = { id: number; name: string; level: number; job: number }
type Page = { items: Item[]; total: number; page: number; size: number }

/** What a value was a moment ago, once it has stood still for ms. */
function useSettled<T>(value: T, ms: number) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}

export function ItemsTab({ active }: TabProps) {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [sub, setSub] = useState('')
  const [job, setJob] = useState('')
  const [lv, setLv] = useState({ min: '', max: '' })
  const [sort, setSort] = useState<Sort>({ key: 'id', dir: 'asc' })
  const [kinds, setKinds] = useState<Record<string, { key: string; label: string }[]>>({})
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Page | null>(null)
  const [error, setError] = useState('')
  const [giving, setGiving] = useState<Item | null>(null)
  const settled = useSettled(q.trim(), 250)
  const levels = useSettled(lv, 250)
  const seq = useRef(0)
  const last = useRef<Item | null>(null)
  if (giving) last.current = giving

  useEffect(() => { api<typeof kinds>('/item-kinds').then(setKinds).catch(() => {}) }, [])
  useEffect(() => { setSub('') }, [kind])
  useEffect(() => { setPage(0) }, [settled, kind, sub, sort, levels, job])

  const params = useMemo(() => {
    const p = new URLSearchParams({ page: String(page), size: String(SIZE), sort: sort.key, dir: sort.dir })
    if (settled) p.set('q', settled)
    if (kind) p.set('kind', kind)
    if (kind && sub) p.set('sub', sub)
    if (job) p.set('job', job)
    if (levels.min) p.set('min', levels.min)
    if (levels.max) p.set('max', levels.max)
    return p.toString()
  }, [settled, kind, sub, sort, levels, job, page])

  useEffect(() => {
    if (!active) return
    const mine = ++seq.current
    api<Page>(`/items?${params}`)
      .then((d) => { if (mine === seq.current) { setData(d); setError('') } })
      .catch((e: Error) => { if (mine === seq.current) setError(e.message) })
  }, [active, params])

  const from = data ? data.page * data.size : 0
  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1

  return (
    <Card>
      <CardHeader>
        <CardTitle>Items</CardTitle>
        <CardAction className="text-sm text-muted-foreground">{data ? `${data.total.toLocaleString('en-US')} item${data.total === 1 ? '' : 's'}` : ''}</CardAction>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input type="search" className="min-w-56 flex-1" maxLength={40} placeholder="Search by name or id" aria-label="Search items by name or id"
            value={q} onChange={(e) => setQ(e.target.value)} />
          <Pick label="Kind" className="w-48" value={kind} options={KINDS} onChange={setKind} />
          <Pick label="Job" className="w-36" value={job} options={JOBS} onChange={setJob} />
          <Input type="number" min={1} max={250} className="w-28" placeholder="Level from" aria-label="Required level from" value={lv.min} onChange={(e) => setLv((o) => ({ ...o, min: e.target.value }))} />
          <Input type="number" min={1} max={250} className="w-28" placeholder="Level to" aria-label="Required level to" value={lv.max} onChange={(e) => setLv((o) => ({ ...o, max: e.target.value }))} />
          {kind && kinds[kind] && <Pick label="Type" className="w-56" value={sub} options={[['', 'All types'], ...kinds[kind].map((s) => [s.key, s.label] as const)]} onChange={setSub} />}
        </div>

        {error ? <p className="py-3 text-sm text-destructive">{error}</p> : !data ? null : !data.items.length ? (
          <p className="py-3 text-sm text-muted-foreground">No item matches.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow><TableHead className="w-14" /><SortHead name="Id" k="id" sort={sort} onSort={setSort} /><SortHead name="Name" k="name" sort={sort} onSort={setSort} /><SortHead name="Level" k="level" sort={sort} onSort={setSort} /><TableHead>Job</TableHead><TableHead>Kind</TableHead><TableHead /></TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((i) => (
                <TableRow key={i.id}>
                  <TableCell><Icon id={i.id} /></TableCell>
                  <TableCell className="tabular-nums">{i.id}</TableCell>
                  <TableCell>{i.name}</TableCell>
                  <TableCell className="tabular-nums">{i.level > 0 ? i.level : <span className="text-muted-foreground">-</span>}</TableCell>
                  <TableCell>{jobsOf(i.job) || <span className="text-muted-foreground">-</span>}</TableCell>
                  <TableCell className="text-muted-foreground">{KIND_OF[Math.floor(i.id / 1_000_000)] ?? ''}</TableCell>
                  <TableCell className="text-right"><Button variant="ghost" size="sm" onClick={() => setGiving(i)}>Give</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {data && data.total > data.size && (
          <div className="flex items-center justify-end gap-2 text-sm">
            <span className="text-muted-foreground">{(from + 1).toLocaleString('en-US')}–{Math.min(data.total, from + data.size).toLocaleString('en-US')} of {data.total.toLocaleString('en-US')}</span>
            <Button variant="outline" size="sm" disabled={data.page === 0} onClick={() => setPage(data.page - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={data.page >= pages - 1} onClick={() => setPage(data.page + 1)}>Next</Button>
          </div>
        )}
      </CardContent>

      <Dialog open={!!giving} onOpenChange={(o) => { if (!o) setGiving(null) }}>
        <DialogContent>{(giving ?? last.current) && <Give item={(giving ?? last.current)!} onClose={() => setGiving(null)} />}</DialogContent>
      </Dialog>
    </Card>
  )
}

type Sort = { key: 'id' | 'name' | 'level'; dir: 'asc' | 'desc' }
/** A column heading that sorts by its column: the same column again turns the order round. */
function SortHead({ name, k, sort, onSort }: { name: string; k: Sort['key']; sort: Sort; onSort: (s: Sort) => void }) {
  const on = sort.key === k
  return (
    <TableHead aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <Button variant="ghost" size="sm" title={`Sort by ${name.toLowerCase()}`} onClick={() => onSort({ key: k, dir: on && sort.dir === 'asc' ? 'desc' : 'asc' })}>
        {name}{on && (sort.dir === 'asc' ? <ArrowUpIcon aria-hidden /> : <ArrowDownIcon aria-hidden />)}
      </Button>
    </TableHead>
  )
}

/** An item's icon from the assets; nothing (not a broken image) for an item that has none. */
function Icon({ id, size = 32 }: { id: number; size?: number }) {
  const [ok, setOk] = useState(true)
  useEffect(() => setOk(true), [id])
  return ok
    ? <img src={`/api/item-icon?id=${id}`} alt="" loading="lazy" width={size} height={size} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} onError={() => setOk(false)} />
    : <span className="inline-block" style={{ width: size, height: size }} />
}

function Give({ item, onClose }: { item: Item; onClose: () => void }) {
  const equip = Math.floor(item.id / 1_000_000) === 1
  const [name, setName] = useState(() => { try { return localStorage.getItem(NAME) ?? '' } catch { return '' } })
  const [quantity, setQuantity] = useState('1')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await api('/players/give', { method: 'POST', body: { name: name.trim(), item: item.id, quantity: equip ? 1 : Number(quantity) } })
      try { localStorage.setItem(NAME, name.trim()) } catch { /* not kept: fine */ }
      toast(`Gave ${equip ? '' : `${Number(quantity)} `}${item.name} to ${name.trim()}.`)
      onClose()
    } catch (err) { setError((err as Error).message); setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2"><Icon id={item.id} />Give {item.name}</DialogTitle>
        <DialogDescription>Item {item.id}. It goes into the inventory of a character who is in the game now.</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor="give-name">Character</FieldLabel>
          <Input id="give-name" maxLength={13} required autoFocus value={name} aria-invalid={error ? true : undefined} onChange={(e) => setName(e.target.value)} />
        </Field>
        {!equip && (
          <Field>
            <FieldLabel htmlFor="give-quantity">Quantity</FieldLabel>
            <Input id="give-quantity" type="number" min={1} max={32767} step={1} required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </Field>
        )}
        {error && <FieldError role="alert">{error}</FieldError>}
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy || !name.trim()}>Give</Button>
      </DialogFooter>
    </form>
  )
}
