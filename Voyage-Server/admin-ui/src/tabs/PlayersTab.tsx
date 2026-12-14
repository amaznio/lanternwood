/**
 * Players: every character, online or not, with a search, filters, and sorting by any column; where each is, on which
 * world and channel, with its GM level, Kick and Ban (for a time or for good; Unban for a banned account) for each.
 * New account makes an account for testing. The server does the searching and sorting and sends one page at a time,
 * so this stays quick with many characters.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Pick, type Option } from '@/components/pick'
import { api } from '@/lib/api'
import { fmt } from '@/lib/format'
import type { TabProps } from '@/App'

const SIZE = 50
const STATUS: Option[] = [['', 'Everyone'], ['online', 'Online'], ['offline', 'Offline'], ['banned', 'Banned']]
const JOBS: Option[] = [['', 'All jobs'], ['beginner', 'Beginner'], ['warrior', 'Warrior'], ['magician', 'Magician'], ['bowman', 'Bowman'], ['thief', 'Thief'], ['pirate', 'Pirate'], ['gm', 'GM']]
const GMS: Option[] = [['', 'GMs and players'], ['yes', 'GMs only'], ['no', 'No GMs']]
const FILTERS = ['q', 'status', 'world', 'job', 'gm', 'min', 'max'] as const
// the first click on a column: names and places A to Z, numbers and times highest and latest first
const FIRST_DESC = new Set(['level', 'channel', 'seen'])
const KEY = 'voyage-admin-players'
// a ban's length: so many minutes, hours or days, or for good (0)
const UNITS: Option[] = [['1', 'minutes'], ['60', 'hours'], ['1440', 'days'], ['0', 'permanently']]
const MOST_MINUTES = 10 * 366 * 24 * 60

type Filters = { q: string; status: string; world: string; job: string; gm: string; min: string; max: string; sort: string; dir: 'asc' | 'desc' }
const DEFAULTS: Filters = { q: '', status: '', world: '', job: '', gm: '', min: '', max: '', sort: 'status', dir: 'asc' }
type Player = {
  name: string; account: string; level: number; job: string; map: number; mapName?: string; world: string; channel: number; gm: number
  online: boolean; bot?: boolean; banned?: boolean; until?: number; reason?: string; seen?: number
}
type Page = { players: Player[]; worlds: { id: number; name: string }[]; characters: number; online: number; banned: number; total: number; page: number; size: number }
type Action = { kind: 'kick' | 'ban' | 'unban' | 'gm'; player: Player } | { kind: 'account' }

/** "1 minute", "90 minutes", "2 hours", "3 days", the way the server says it to the player. */
const span = (m: number) => {
  const [n, unit] = m % 1440 === 0 ? [m / 1440, 'day'] : m % 60 === 0 ? [m / 60, 'hour'] : [m, 'minute']
  return `${n} ${unit}${n === 1 ? '' : 's'}`
}

/** The filters and order this browser used last (not the search). */
function remembered(): Filters {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}'), q: '' } } catch { return { ...DEFAULTS } }
}

/** What a value was a moment ago, once it has stood still for ms. */
function useSettled<T>(value: T, ms: number) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}

export function PlayersTab({ active }: TabProps) {
  const [f, setF] = useState<Filters>(remembered)
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Page | null>(null)
  const [action, setAction] = useState<Action | null>(null)
  const [refresh, setRefresh] = useState(0)
  // the typed ones wait until typing stops
  const [typing, setTyping] = useState({ q: f.q, min: f.min, max: f.max })
  const settled = useSettled(typing, 250)
  const seq = useRef(0)

  const change = (patch: Partial<Filters>) => { setF((o) => ({ ...o, ...patch })); setPage(0) }
  useEffect(() => { change({ ...settled, q: settled.q.trim() }) }, [settled])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ ...f, q: undefined })) } catch { /* not kept: fine */ } }, [f])
  const filtered = FILTERS.some((k) => f[k])

  const params = useMemo(() => {
    const p = new URLSearchParams({ sort: f.sort, dir: f.dir, page: String(page), size: String(SIZE) })
    for (const k of FILTERS) if (f[k]) p.set(k, f[k])
    return p.toString()
  }, [f, page])

  // the list, again every few seconds while the tab is showing (and not while a window is open over it)
  useEffect(() => {
    if (!active || action) return
    let stop = false
    const run = async () => {
      const mine = ++seq.current
      try {
        const d = await api<Page>(`/players?${params}`)
        if (stop || mine !== seq.current) return   // an older answer, after a newer question
        setData(d); setPage((p) => (p === d.page ? p : d.page))
        // a world remembered from before that is gone shows all of them
        if (f.world && !d.worlds.some((w) => String(w.id) === f.world)) change({ world: '' })
      } catch { /* the next try */ }
    }
    run()
    const t = setInterval(run, 5000)
    return () => { stop = true; clearInterval(t) }
  }, [active, action, params, refresh])   // eslint-disable-line react-hooks/exhaustive-deps

  const sortBy = (key: string) => {
    if (f.sort === key) change({ dir: f.dir === 'asc' ? 'desc' : 'asc' })
    else change({ sort: key, dir: FIRST_DESC.has(key) ? 'desc' : 'asc' })
  }
  const clear = () => { setTyping({ q: '', min: '', max: '' }); change({ q: '', status: '', world: '', job: '', gm: '', min: '', max: '' }) }

  const worldOptions: Option[] = [['', 'All worlds'], ...(data?.worlds ?? []).map((w) => [String(w.id), w.name] as const)]
  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1
  const from = data ? data.page * data.size : 0

  const COLUMNS: { key?: string; name: string; num?: boolean; cell: (p: Player) => React.ReactNode }[] = [
    { key: 'name', name: 'Character', cell: (p) => <span className="inline-flex items-center gap-1.5">{p.name}{p.gm > 0 && <Badge variant="secondary">GM {p.gm}</Badge>}{p.bot && <Badge variant="secondary">bot</Badge>}</span> },
    { key: 'account', name: 'Account', cell: (p) => <span className="text-muted-foreground">{p.account}</span> },
    { key: 'level', name: 'Level', num: true, cell: (p) => p.level },
    { key: 'job', name: 'Job', cell: (p) => p.job },
    { key: 'map', name: 'Map', cell: (p) => (p.mapName ? `${p.mapName} (${p.map})` : String(p.map)) },
    { key: 'world', name: 'World', cell: (p) => p.world },
    { key: 'channel', name: 'Channel', num: true, cell: (p) => (p.online ? p.channel : '-') },
    { key: 'status', name: 'Status', cell: (p) => (
      <span className="inline-flex items-center gap-1.5">
        {p.online ? <Badge variant="success">online</Badge> : <Badge variant="outline">offline</Badge>}
        {p.banned && (
          <Tooltip>
            <TooltipTrigger render={<Badge variant="destructive" />}>{p.until ? `banned, ${fmt.span(p.until - Date.now())} left` : 'banned'}</TooltipTrigger>
            <TooltipContent>{[p.until ? `Until ${fmt.day(p.until)}.` : 'For good.', p.reason].filter(Boolean).join(' ')}</TooltipContent>
          </Tooltip>
        )}
      </span>
    ) },
    { key: 'seen', name: 'Last online', cell: (p) => (p.online ? 'now' : p.seen ? <span title={fmt.day(p.seen)}>{fmt.ago(p.seen)}</span> : <span className="text-muted-foreground">never</span>) },
    { name: '', cell: (p) => (
      <span className="inline-flex gap-1.5">
        <Button variant="ghost" size="sm" onClick={() => setAction({ kind: 'gm', player: p })}>GM level</Button>
        <Button variant="ghost" size="sm" disabled={!p.online} title={p.online ? undefined : 'Not in the game'} onClick={() => setAction({ kind: 'kick', player: p })}>Kick</Button>
        {p.banned
          ? <Button variant="ghost" size="sm" onClick={() => setAction({ kind: 'unban', player: p })}>Unban</Button>
          : <Button variant="destructive" size="sm" onClick={() => setAction({ kind: 'ban', player: p })}>Ban</Button>}
      </span>
    ) },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Players</CardTitle>
        <CardAction className="flex items-center gap-3">
          {data && <span className="text-sm text-muted-foreground">{fmt.count(data.characters)} character{data.characters === 1 ? '' : 's'}, {data.online} playing{data.banned ? `, ${data.banned} banned` : ''}</span>}
          <Button variant="outline" onClick={() => setAction({ kind: 'account' })}>New account</Button>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input type="search" className="min-w-56 flex-1" maxLength={30} placeholder="Search characters or accounts" aria-label="Search characters or accounts"
            value={typing.q} onChange={(e) => setTyping((t) => ({ ...t, q: e.target.value }))} />
          <Pick label="Status" className="w-32" value={f.status} options={STATUS} onChange={(v) => change({ status: v })} />
          <Pick label="World" className="w-36" value={f.world} options={worldOptions} onChange={(v) => change({ world: v })} />
          <Pick label="Job" className="w-32" value={f.job} options={JOBS} onChange={(v) => change({ job: v })} />
          <Input type="number" min={1} max={250} className="w-28" placeholder="Level from" aria-label="Level from" value={typing.min} onChange={(e) => setTyping((t) => ({ ...t, min: e.target.value }))} />
          <Input type="number" min={1} max={250} className="w-28" placeholder="Level to" aria-label="Level to" value={typing.max} onChange={(e) => setTyping((t) => ({ ...t, max: e.target.value }))} />
          <Pick label="GM" className="w-40" value={f.gm} options={GMS} onChange={(v) => change({ gm: v })} />
          {(filtered || typing.q || typing.min || typing.max) && <Button variant="ghost" size="sm" onClick={clear}>Clear filters</Button>}
        </div>

        {!data ? null : !data.players.length ? (
          <p className="py-3 text-sm text-muted-foreground">{data.characters ? 'No character matches the search and filters.' : 'There are no characters yet.'}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((c, i) => (
                  <TableHead key={c.key ?? i} aria-sort={c.key && f.sort === c.key ? (f.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {c.key && (
                      <Button variant="ghost" size="sm" title={`Sort by ${c.name.toLowerCase()}`} onClick={() => sortBy(c.key!)}>
                        {c.name}
                        {f.sort === c.key && (f.dir === 'asc' ? <ArrowUpIcon aria-hidden /> : <ArrowDownIcon aria-hidden />)}
                      </Button>
                    )}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.players.map((p) => (
                <TableRow key={`${p.name}`}>
                  {COLUMNS.map((c, i) => <TableCell key={c.key ?? i}>{c.cell(p)}</TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {data && (data.total > data.size ? (
          <div className="flex items-center justify-end gap-2 text-sm">
            <span className="text-muted-foreground">{(from + 1).toLocaleString('en-US')}–{Math.min(data.total, from + data.size).toLocaleString('en-US')} of {data.total.toLocaleString('en-US')}</span>
            <Button variant="outline" size="sm" disabled={data.page === 0} onClick={() => setPage(data.page - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={data.page >= pages - 1} onClick={() => setPage(data.page + 1)}>Next</Button>
          </div>
        ) : data.total < data.characters ? <span className="text-sm text-muted-foreground">{data.total} of {fmt.count(data.characters)} match</span> : null)}
      </CardContent>

      <PlayerDialogs action={action} onClose={() => { setAction(null); setRefresh((n) => n + 1) }} />
    </Card>
  )
}

/** The windows over the list: ask before kicking, banning or unbanning, a GM level to pick, a new account to make. */
function PlayerDialogs({ action, onClose }: { action: Action | null; onClose: () => void }) {
  // keep the last one's words on screen while the window fades out
  const last = useRef<Action | null>(null)
  if (action) last.current = action
  const shown = action ?? last.current
  return (
    <Dialog open={!!action} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent>
        {shown?.kind === 'account' && <NewAccount onClose={onClose} />}
        {shown && shown.kind !== 'account' && (shown.kind === 'gm' ? <GmLevel player={shown.player} onClose={onClose} /> : <Confirm kind={shown.kind} player={shown.player} onClose={onClose} />)}
      </DialogContent>
    </Dialog>
  )
}

function Confirm({ kind, player: p, onClose }: { kind: 'kick' | 'ban' | 'unban'; player: Player; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const [amount, setAmount] = useState('1')
  const [unit, setUnit] = useState('1440')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const banning = kind === 'ban'
  const [title, text, go] = {
    kick: [`Kick ${p.name}?`, `${p.name} is disconnected from the game and can log in again.`, 'Kick'],
    ban: [`Ban ${p.name}?`, `${p.name}'s account is banned, with every character on it${p.online ? '; they are told for how long and why, and disconnected' : ''}. A permanent ban also bans the machine their game ran on.`, 'Ban'],
    unban: [`Unban ${p.name}?`, `${p.name}'s account can log in again, with every character on it.`, 'Unban'],
  }[kind]

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const minutes = unit === '0' ? 0 : Number(amount) * Number(unit)
    if (banning && unit !== '0' && !(Number.isInteger(Number(amount)) && Number(amount) >= 1 && minutes <= MOST_MINUTES)) {
      setError('A ban lasts from a minute to ten years, in whole numbers.')
      return
    }
    setBusy(true)
    try {
      await api(`/players/${kind}`, { method: 'POST', body: { name: p.name, reason: banning ? reason : '', ...(banning ? { minutes } : {}) } })
      toast({ kick: `${p.name} was kicked.`, ban: `${p.name} is banned ${minutes ? `for ${span(minutes)}` : 'permanently'}.`, unban: `${p.name} is no longer banned.` }[kind])
    } catch (err) { toast.error((err as Error).message, { duration: 6000 }) }
    onClose()
  }
  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{text}</DialogDescription></DialogHeader>
      {banning && (
        <div className="grid gap-3">
          <Field orientation="horizontal" data-invalid={error ? true : undefined}>
            <FieldLabel>Ban for</FieldLabel>
            {unit !== '0' && <Input type="number" min={1} step={1} className="w-24" aria-label="How many" autoFocus aria-invalid={error ? true : undefined} value={amount} onChange={(e) => setAmount(e.target.value)} />}
            <Pick label="Minutes, hours or days, or permanently" className="w-40" value={unit} options={UNITS} onChange={setUnit} />
          </Field>
          <Input maxLength={100} placeholder="Reason (the player is told it)" aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          {error && <FieldError>{error}</FieldError>}
        </div>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" variant={banning ? 'destructive' : 'default'} disabled={busy} autoFocus={!banning}>{go}</Button>
      </DialogFooter>
    </form>
  )
}

/** The window for a character's GM level, 0 (a player) to 6. */
function GmLevel({ player: p, onClose }: { player: Player; onClose: () => void }) {
  const [level, setLevel] = useState(String(p.gm))
  const options = useMemo<Option[]>(() => [0, 1, 2, 3, 4, 5, 6].map((n) => [String(n), n === 0 ? '0 (a player)' : n === 6 ? '6 (every command)' : String(n)] as const), [])
  const set = async () => {
    const n = Number(level)
    if (n !== p.gm) {
      try {
        await api('/players/gm', { method: 'POST', body: { name: p.name, level: n } })
        toast(n ? `${p.name} is now GM level ${n}.` : `${p.name} is no longer a GM.`)
      } catch (e) { toast.error((e as Error).message, { duration: 6000 }) }
    }
    onClose()
  }
  return (
    <div className="grid gap-4">
      <DialogHeader>
        <DialogTitle>GM level for {p.name}</DialogTitle>
        <DialogDescription>{p.online ? `${p.name} is in the game: the new level works at once, and they are told.` : `${p.name} has the new level from their next login.`}</DialogDescription>
      </DialogHeader>
      <Field orientation="horizontal"><FieldLabel>GM level</FieldLabel><Pick label="GM level" className="w-48" value={level} options={options} onChange={setLevel} /></Field>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button onClick={set}>Set</Button>
      </DialogFooter>
    </div>
  )
}

/** The window for a new account: name, password and gender; it stays open with the server's words when it can't. */
function NewAccount({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [pass, setPass] = useState('')
  const [gender, setGender] = useState('0')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(''); setBusy(true)
    try {
      await api('/accounts', { method: 'POST', body: { name: name.trim(), password: pass, gender: Number(gender) } })
      toast(`Made the account ${name.trim()}. Log in with it to make its characters.`)
      onClose()
    } catch (err) { setError((err as Error).message); setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>New account</DialogTitle>
        <DialogDescription>An account for testing. Log in with it to make its characters; the terms are already agreed.</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="account-name">Account name</FieldLabel>
          <Input id="account-name" maxLength={12} autoComplete="off" spellCheck={false} placeholder="4 to 12 letters and digits" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="account-password">Password</FieldLabel>
          <Input id="account-password" maxLength={12} autoComplete="off" spellCheck={false} placeholder="4 to 12 characters" value={pass} onChange={(e) => setPass(e.target.value)} />
        </Field>
        <Field orientation="horizontal">
          <FieldLabel>Gender</FieldLabel>
          <Pick label="Gender" className="w-32" value={gender} options={[['0', 'Male'], ['1', 'Female']]} onChange={setGender} />
        </Field>
        {error && <FieldError>{error}</FieldError>}
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy}>Make account</Button>
      </DialogFooter>
    </form>
  )
}
