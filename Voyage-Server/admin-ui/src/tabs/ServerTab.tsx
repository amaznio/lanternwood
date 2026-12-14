/**
 * Server: how it is doing (who is on, in each world and channel), a notice to everyone, Restart and Shut down, the
 * worlds (channels, rates, messages) and every other setting of config.yaml, and the console.
 *
 * Settings are changed here and saved together; the server reads its settings when it starts, so saving offers the
 * restart.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useConfirm } from '@/components/confirm'
import { Pick } from '@/components/pick'
import { api } from '@/lib/api'
import { fmt } from '@/lib/format'
import type { TabProps } from '@/App'

const SHOWN = 2000   // console lines on the page at once
const RATES = [['exp_rate', 'EXP'], ['meso_rate', 'Meso'], ['drop_rate', 'Drop'], ['boss_drop_rate', 'Boss drop'], ['quest_rate', 'Quest'], ['fishing_rate', 'Fishing'], ['travel_rate', 'Travel']] as const
const FLAGS = ['Nothing', 'Event', 'New', 'Hot']
const words = (key: string) => key.toLowerCase().replace(/_/g, ' ').replace(/^use /, '').replace(/^./, (c) => c.toUpperCase())

type Kind = 'bool' | 'int' | 'number' | 'text' | 'block' | string
type Opt = { key: string; kind: Kind; value: string; note?: string; secret?: boolean; set?: boolean }
type Group = { title: string; notes?: string[]; options: Opt[] }
type World = { index: number; name: string; fields: Record<string, { value: string } | undefined> }
type Settings = { groups: Group[]; worlds: World[] }
type Status = {
  online: boolean; since: number; players: number; bots?: number; memory: { used: number; max: number }; assets: string; customs: string
  worlds: { name: string; players: number; channels: { id: number; players: number }[] }[]
}
type Line = { n: number; t: number; level: 'log' | 'warn' | 'error'; text: string }
type Value = string | number | boolean
type WorldEdits = Record<number, Record<string, Value>>

const typed = (o: Opt): Value => (o.kind === 'bool' ? o.value === 'true' : o.kind === 'int' || o.kind === 'number' ? Number(o.value) : o.value)
const RESTART = { title: 'Restart the server?', text: 'Everyone playing is disconnected and can come back in about a minute.', go: 'Restart' }

/** An input for one value: a checkbox, a number or a line of text, by the kind the file has. */
function SettingInput({ id, kind, value, changed, onSet, label, secret, placeholder, className }: {
  id?: string; kind: Kind; value: Value; changed: Value | undefined; onSet: (v: Value | undefined) => void
  label: string; secret?: boolean; placeholder?: string; className?: string
}) {
  const [text, setText] = useState(String(changed ?? value))
  const num = kind === 'int' || kind === 'number'
  if (kind === 'bool') {
    return <Checkbox id={id} aria-label={label} checked={(changed ?? value) === true} onCheckedChange={(c) => onSet(c === value ? undefined : c)} />
  }
  return (
    <Input
      id={id} type={secret ? 'password' : num ? 'number' : 'text'} step={kind === 'number' ? 'any' : num ? 1 : undefined}
      value={text} aria-label={label} autoComplete="off" placeholder={secret ? 'unchanged' : placeholder}
      className={className}
      aria-invalid={num && text !== '' && !Number.isFinite(Number(text)) ? true : undefined}
      onChange={(e) => {
        const t = e.target.value
        setText(t)
        const v = num ? (t === '' ? NaN : Number(t)) : t
        if (num && !Number.isFinite(v)) return
        onSet((secret ? t === '' : v === value) ? undefined : v)
      }}
    />
  )
}

export function ServerTab({ active, onDirty }: TabProps) {
  const confirm = useConfirm()
  const [status, setStatus] = useState<Status | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [file, setFile] = useState('')
  const [busy, setBusy] = useState(false)
  const [serverEdits, setServerEdits] = useState<Record<string, Value>>({})
  const [worldEdits, setWorldEdits] = useState<WorldEdits>({})
  const [version, setVersion] = useState(0)   // new inputs after a save or a discard, so they start from the file again
  const [find, setFind] = useState('')
  const [open, setOpen] = useState<string[]>([])
  const [lines, setLines] = useState<Line[]>([])
  const [filter, setFilter] = useState('')
  const [only, setOnly] = useState(false)
  const [follow, setFollow] = useState(true)
  const [notice, setNotice] = useState('')
  const lastLine = useRef(0)
  const loading = useRef<Promise<void> | null>(null)
  const list = useRef<HTMLDivElement>(null)

  const count = Object.keys(serverEdits).length + Object.values(worldEdits).reduce((n, m) => n + Object.keys(m).length, 0)
  useEffect(() => { onDirty(count > 0) }, [count, onDirty])

  // ---------------------------------------------------------------- running
  const act = async (action: 'restart' | 'shutdown', ask: { title: string; text: string; go: string }) => {
    if (busy || !(await confirm({ ...ask, danger: action === 'shutdown' }))) return
    setBusy(true)
    try {
      await api('/control', { method: 'POST', body: { action } })
      toast(action === 'restart' ? 'Restarting. It takes about a minute; then sign in again.' : 'Shutting down.')
    } catch (e) { toast.error((e as Error).message, { duration: 6000 }); setBusy(false) }
  }
  const sendNotice = async (e: FormEvent) => {
    e.preventDefault()
    if (!notice.trim()) return
    try { await api('/notice', { method: 'POST', body: { text: notice } }); toast('Sent.'); setNotice('') } catch (err) { toast.error((err as Error).message, { duration: 6000 }) }
  }

  // ---------------------------------------------------------------- settings
  const setServer = (key: string) => (v: Value | undefined) => setServerEdits((m) => {
    const next = { ...m }
    if (v === undefined) delete next[key]; else next[key] = v
    return next
  })
  const setWorld = (index: number, key: string) => (v: Value | undefined) => setWorldEdits((all) => {
    const m = { ...all[index] }
    if (v === undefined) delete m[key]; else m[key] = v
    const next = { ...all }
    if (Object.keys(m).length) next[index] = m; else delete next[index]
    return next
  })
  const clearEdits = () => { setServerEdits({}); setWorldEdits({}); setVersion((n) => n + 1) }
  const save = async () => {
    const body = { server: serverEdits, worlds: Object.entries(worldEdits).map(([index, fields]) => ({ index: Number(index), fields })) }
    try {
      const r = await api<{ settings: Settings; changed: number }>('/settings', { method: 'PUT', body })
      setSettings(r.settings); clearEdits()
      if (!r.changed) toast('Nothing to change.')
      else if (await confirm({ title: 'Saved', text: `${r.changed} line${r.changed === 1 ? '' : 's'} changed in the settings file. The server reads it when it starts: restart it now? Everyone playing is disconnected for about a minute.`, go: 'Restart now' })) act('restart', RESTART)
      else toast('Saved. It takes effect the next time the server starts.')
    } catch (e) { toast.error((e as Error).message, { duration: 6000 }) }
  }

  const worldsOpt = settings?.groups.flatMap((g) => g.options).find((o) => o.key === 'WORLDS')
  const shownWorlds = settings
    ? settings.worlds.slice(0, Math.max(1, Math.min(settings.worlds.length, Number(serverEdits.WORLDS ?? worldsOpt?.value ?? 1))))
    : []
  const q = find.trim().toLowerCase()
  const groups = useMemo(() => (settings?.groups ?? [])
    .map((g) => ({ ...g, options: g.options.filter((o) => o.key !== 'WORLDS' && (!q || o.key.toLowerCase().includes(q) || words(o.key).toLowerCase().includes(q) || (o.note || '').toLowerCase().includes(q))) }))
    .filter((g) => g.options.length), [settings, q])

  // ---------------------------------------------------------------- the console
  const readLog = useCallback(async () => {
    const batch = (await api<Line[]>(`/log?after=${lastLine.current}`)).filter((l) => l.n > lastLine.current)
    if (!batch.length) return
    lastLine.current = batch[batch.length - 1].n
    setLines((old) => { const all = old.concat(batch); return all.length > SHOWN * 2 ? all.slice(-SHOWN) : all })
  }, [])
  const shownLines = useMemo(() => {
    const f = filter.toLowerCase()
    return lines.filter((l) => (!only || l.level !== 'log') && (!f || l.text.toLowerCase().includes(f))).slice(-SHOWN)
  }, [lines, filter, only])
  useLayoutEffect(() => {
    const view = list.current?.querySelector('[data-slot=scroll-area-viewport]')
    if (follow && view) view.scrollTop = view.scrollHeight
  }, [shownLines, follow])

  // ---------------------------------------------------------------- the page
  const load = useCallback(() => (loading.current ??= (async () => {
    const [s, st] = await Promise.all([api<{ settings: Settings; file: string }>('/settings'), api<Status>('/status')])
    setSettings(s.settings); setFile(s.file); setStatus(st)
    await readLog()
  })().catch((e) => { loading.current = null; throw e })), [readLog])
  useEffect(() => {
    if (!active) return
    let stop = false
    const timers: number[] = []
    load().then(() => {
      if (stop) return
      timers.push(
        window.setInterval(() => api<Status>('/status').then(setStatus, () => setStatus(null)), 8000),
        window.setInterval(() => readLog().catch(() => {}), 1000))
    }).catch((e: Error) => toast.error(e.message, { duration: 6000 }))
    return () => { stop = true; timers.forEach(clearInterval) }
  }, [active, load, readLog])

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Running</CardTitle>
          {status && (
            <CardAction className="flex items-center gap-2">
              {busy && <span className="text-sm text-muted-foreground">Working...</span>}
              <Button variant="outline" disabled={busy} onClick={() => act('restart', RESTART)}>Restart</Button>
              <Button variant="destructive" disabled={busy} onClick={() => act('shutdown', { title: 'Shut the server down?', text: 'Everyone playing is disconnected, and this page goes with it: the server has to be started again from where it runs.', go: 'Shut down' })}>Shut down</Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="grid gap-4">
          {status ? (
            <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5">
              <dt>Server</dt>
              <dd className="flex items-center gap-2">
                <Badge variant={status.online ? 'success' : 'outline'}>{status.online ? 'online' : 'starting'}</Badge>
                up {fmt.span(Date.now() - status.since)}
              </dd>
              <dt>Playing</dt>
              <dd>{status.bots ? `${status.players} (${status.bots} of them bots)` : status.players}</dd>
              {status.worlds.map((w) => [
                <dt key={`${w.name}-t`}>{w.name}</dt>,
                <dd key={`${w.name}-d`}>{w.players} playing; channels {w.channels.map((c) => `${c.id}: ${c.players}`).join(', ')}</dd>,
              ])}
              <dt>Memory</dt>
              <dd>{fmt.bytes(status.memory.used)} of {fmt.bytes(status.memory.max)}</dd>
              <dt>Game data</dt>
              <dd><code>{status.assets}</code> with the customs in <code>{status.customs}</code></dd>
            </dl>
          ) : <p>{busy ? 'Waiting for the server...' : 'No answer.'}</p>}
          <form onSubmit={sendNotice} className="flex gap-2">
            <Input maxLength={200} placeholder="A notice everyone in the game sees" aria-label="Notice" value={notice} onChange={(e) => setNotice(e.target.value)} />
            <Button type="submit" variant="outline">Send</Button>
          </form>
        </CardContent>
      </Card>

      {settings && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Worlds</CardTitle>
              <CardDescription>Of the {settings.worlds.length} the settings file describes. Rates are multipliers of the game's own.</CardDescription>
              {worldsOpt && (
                <CardAction>
                  <Field orientation="horizontal">
                    <FieldLabel htmlFor="worlds-count">Worlds</FieldLabel>
                    <SettingInput id="worlds-count" key={`w${version}`} kind="int" value={Number(worldsOpt.value)} changed={serverEdits.WORLDS} onSet={setServer('WORLDS')} label="Number of worlds" className="w-20" />
                  </Field>
                </CardAction>
              )}
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>{['World', 'Channels', ...RATES.map((r) => r[1]), 'Flag', 'Scrolling message', 'Event message'].map((t) => <TableHead key={t}>{t}</TableHead>)}</TableRow>
                </TableHeader>
                <TableBody>
                  {shownWorlds.map((w) => {
                    const edits = worldEdits[w.index] ?? {}
                    const cell = (key: string, kind: 'int' | 'text', label: string) => {
                      const f = w.fields[key]
                      const value: Value = f ? (kind === 'text' ? f.value : Number(f.value)) : ''
                      return (
                        <TableCell key={key}>
                          <SettingInput key={`${w.index}${key}${version}`} kind={kind} value={Number.isNaN(value) ? '' : value} changed={edits[key]} onSet={setWorld(w.index, key)}
                            label={`${w.name}: ${label}`} placeholder={!f && kind !== 'text' ? 'default' : undefined} className={kind === 'int' ? 'w-24' : 'min-w-48'} />
                        </TableCell>
                      )
                    }
                    const was = Number(w.fields.flag?.value ?? 0)
                    return (
                      <TableRow key={w.index}>
                        <TableHead scope="row">{w.name}</TableHead>
                        {cell('channels', 'int', 'channels')}
                        {RATES.map(([k, label]) => cell(k, 'int', label))}
                        <TableCell>
                          <Pick label={`${w.name}: flag`} className="w-28" value={String(edits.flag ?? was)} options={FLAGS.map((n, i) => [String(i), n] as const)}
                            onChange={(v) => setWorld(w.index, 'flag')(Number(v) === was ? undefined : Number(v))} />
                        </TableCell>
                        {cell('server_message', 'text', 'scrolling message')}
                        {cell('event_message', 'text', 'event message')}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Settings</CardTitle>
              <CardDescription>Every setting in {file}, under the headings the file has. A change is written to the file when you save and takes effect when the server next starts.</CardDescription>
              <CardAction>
                <Input type="search" className="w-64" placeholder="Find a setting" aria-label="Find a setting" value={find} onChange={(e) => setFind(e.target.value)} />
              </CardAction>
            </CardHeader>
            <CardContent>
              {groups.length ? (
                <Accordion multiple value={q ? groups.map((g) => g.title) : open} onValueChange={(v) => setOpen(v as string[])}>
                  {groups.map((g) => (
                    <AccordionItem key={g.title} value={g.title}>
                      <AccordionTrigger>{g.title} ({g.options.length})</AccordionTrigger>
                      <AccordionContent>
                        {g.notes?.length ? <p>{g.notes.join(' ')}</p> : null}
                        <FieldGroup>
                          {g.options.map((o, i) => {
                            const id = `setting-${o.key}`
                            const note = o.kind === 'block' ? 'A list: change it in the settings file itself.' : o.secret ? `${o.set ? 'Set.' : 'Not set.'} Type a new one to change it. ${o.note || ''}` : o.note || ''
                            return (
                              <div key={o.key} className="grid gap-4">
                                {i > 0 && <Separator />}
                                <Field orientation="responsive">
                                  <FieldContent>
                                    <FieldLabel htmlFor={id}>{words(o.key)}{o.key in serverEdits && <Badge variant="outline">changed</Badge>}</FieldLabel>
                                    <FieldDescription><code>{o.key}</code> {note}</FieldDescription>
                                  </FieldContent>
                                  {o.kind === 'block'
                                    ? <pre>{o.value || '(empty)'}</pre>
                                    : <SettingInput id={id} key={`${o.key}${version}`} kind={o.kind} value={o.secret ? '' : typed(o)} changed={serverEdits[o.key]} onSet={setServer(o.key)} label={words(o.key)} secret={o.secret} />}
                                </Field>
                              </div>
                            )
                          })}
                        </FieldGroup>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              ) : <p>No setting matches.</p>}
            </CardContent>
          </Card>
        </>
      )}

      {count > 0 && (
        <div className="sticky bottom-3 z-10">
          <Card size="sm">
            <CardContent className="flex items-center justify-between gap-3">
              <span>{count} change{count === 1 ? '' : 's'} not saved</span>
              <div className="flex gap-2">
                <Button variant="outline" onClick={clearEdits}>Discard</Button>
                <Button onClick={save}>Save</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader><CardTitle>Console</CardTitle></CardHeader>
        <CardContent className="grid gap-3">
          <FieldGroup className="sm:flex-row sm:items-center">
            <Input type="search" className="sm:w-64" placeholder="Show lines with..." aria-label="Show lines with" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <Field orientation="horizontal" className="sm:w-auto">
              <Checkbox id="only" checked={only} onCheckedChange={(c) => setOnly(c === true)} />
              <FieldLabel htmlFor="only">Warnings and errors only</FieldLabel>
            </Field>
            <Field orientation="horizontal" className="sm:w-auto">
              <Checkbox id="follow" checked={follow} onCheckedChange={(c) => setFollow(c === true)} />
              <FieldLabel htmlFor="follow">Follow</FieldLabel>
            </Field>
          </FieldGroup>
          <ScrollArea ref={list} className="h-96 rounded-md border border-border bg-inset text-inset-foreground" role="log" aria-label="Server console">
            <div className="grid gap-0.5 p-2 font-mono text-xs">
              {shownLines.map((l) => (
                <div key={l.n} className="flex items-baseline gap-2 whitespace-pre-wrap break-all">
                  <time className="text-log-time">{fmt.clock(l.t)}</time>
                  {l.level !== 'log' && <Badge variant="outline" className={l.level === 'error' ? 'border-log-error text-log-error' : 'border-log-warn text-log-warn'}>{l.level === 'warn' ? 'warning' : 'error'}</Badge>}
                  <span className={l.level === 'error' ? 'text-log-error' : l.level === 'warn' ? 'text-log-warn' : undefined}>{l.text}</span>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </>
  )
}
