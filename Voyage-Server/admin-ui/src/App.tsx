/**
 * The server's admin page: signing in, and the tabs. A tab is made the first time it is opened and kept, so going to
 * another and back loses nothing (settings not yet saved stay where they were).
 */
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Boxes, LogOut, Server, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ConfirmProvider } from '@/components/confirm'
import { api, whenSignedOut } from '@/lib/api'
import { ServerTab } from '@/tabs/ServerTab'
import { PlayersTab } from '@/tabs/PlayersTab'
import { ItemsTab } from '@/tabs/ItemsTab'

const TABS = [
  { id: 'server', name: 'Server', Icon: Server, Tab: ServerTab },
  { id: 'players', name: 'Players', Icon: Users, Tab: PlayersTab },
  { id: 'items', name: 'Items', Icon: Boxes, Tab: ItemsTab },
] as const
type TabId = (typeof TABS)[number]['id']
export type TabProps = { active: boolean; onDirty: (dirty: boolean) => void }

type Phase = { kind: 'loading' } | { kind: 'failed'; message: string } | { kind: 'in' } | { kind: 'out'; message: string }

export default function App() {
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' })

  useEffect(() => {
    api<{ in: boolean }>('/session')
      .then((s) => setPhase(s.in ? { kind: 'in' } : { kind: 'out', message: '' }))
      .catch((e: Error) => setPhase({ kind: 'failed', message: e.message }))
  }, [])
  useEffect(() => whenSignedOut(() => setPhase({ kind: 'out', message: 'You were signed out (or the server started again). Sign in again.' })), [])

  return (
    <TooltipProvider>
      <ConfirmProvider>
        {phase.kind === 'in' && <Shell />}
        {phase.kind === 'out' && <SignIn message={phase.message} onIn={() => setPhase({ kind: 'in' })} />}
        {phase.kind === 'failed' && (
          <div className="mx-auto mt-[12vh] w-full max-w-sm px-4">
            <Card>
              <CardHeader><CardTitle>Lanternwood Admin Panel</CardTitle><CardDescription>{phase.message}</CardDescription></CardHeader>
            </Card>
          </div>
        )}
        <Toaster position="bottom-center" />
      </ConfirmProvider>
    </TooltipProvider>
  )
}

function SignIn({ message, onIn }: { message: string; onIn: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState(message)
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLInputElement>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    try { await api('/login', { method: 'POST', body: { password } }); onIn() }
    catch (err) { setError((err as Error).message); setBusy(false); box.current?.select() }
  }
  return (
    <div className="mx-auto mt-[12vh] w-full max-w-sm px-4">
      <Card>
        <CardHeader>
          <CardTitle>Lanternwood Admin Panel</CardTitle>
          <CardDescription>Sign in with the password set as ADMIN_PASSWORD (in config.yaml, or in the environment).</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit}>
            <FieldGroup>
              <Field data-invalid={error ? true : undefined}>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Input id="password" ref={box} type="password" name="password" autoComplete="current-password" required autoFocus
                  aria-invalid={error ? true : undefined} value={password} onChange={(e) => setPassword(e.target.value)} />
                {error && <FieldError role="alert">{error}</FieldError>}
              </Field>
              <Button type="submit" disabled={busy}>Sign in</Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

const fromHash = (): TabId => (TABS.find((t) => t.id === location.hash.slice(1))?.id ?? TABS[0].id)

function Shell() {
  const [current, setCurrent] = useState<TabId>(fromHash)
  const [visited, setVisited] = useState<Set<TabId>>(() => new Set([fromHash()]))
  const dirty = useRef(new Set<TabId>())

  useEffect(() => {
    const open = () => { const id = fromHash(); setCurrent(id); setVisited((v) => (v.has(id) ? v : new Set(v).add(id))) }
    addEventListener('hashchange', open)
    return () => removeEventListener('hashchange', open)
  }, [])
  useEffect(() => { document.title = `${TABS.find((t) => t.id === current)!.name} - Lanternwood Admin Panel` }, [current])
  // leaving the page with settings not yet saved asks first
  useEffect(() => {
    const ask = (e: BeforeUnloadEvent) => { if (dirty.current.size) { e.preventDefault(); e.returnValue = '' } }
    addEventListener('beforeunload', ask)
    return () => removeEventListener('beforeunload', ask)
  }, [])

  const setDirty = useCallback((id: TabId) => (on: boolean) => { if (on) dirty.current.add(id); else dirty.current.delete(id) }, [])
  const signOut = async () => {
    try { await api('/logout', { method: 'POST' }) } catch { /* signed out either way */ }
    location.reload()
  }

  return (
    <Tabs orientation="vertical" value={current} onValueChange={(v) => { location.hash = String(v) }} className="min-h-screen gap-0 max-md:flex-col">
      <aside className="on-cloth flex flex-none flex-col gap-7 border-sidebar-border bg-sidebar p-4 text-sidebar-foreground max-md:flex-row max-md:flex-wrap max-md:items-center max-md:gap-3 max-md:border-b md:sticky md:top-0 md:h-screen md:w-60 md:border-r">
        <Brand />
        <TabsList aria-label="Sections" className="h-auto w-full gap-1 bg-transparent p-0 max-md:w-auto max-md:flex-row">
          {TABS.map((t) => (
            <TabsTrigger key={t.id} value={t.id}
              className="h-10 flex-none justify-start px-3.5 text-[15px] text-sidebar-foreground/80 hover:text-sidebar-foreground data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground focus-visible:outline-sidebar-ring max-md:w-auto">
              <t.Icon />{t.name}
            </TabsTrigger>
          ))}
        </TabsList>
        <Button variant="ghost" size="sm" onClick={signOut}
          className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-sidebar-ring max-md:ml-auto md:mt-auto md:justify-start">
          <LogOut />Sign out
        </Button>
      </aside>
      <main className="min-w-0 flex-1">
        {TABS.map(({ id, Tab }) => visited.has(id) && (
          <TabsContent key={id} value={id} keepMounted>
            <div className="mx-auto grid w-full max-w-[1500px] gap-5 p-6 max-sm:p-4"><Tab active={current === id} onDirty={setDirty(id)} /></div>
          </TabsContent>
        ))}
      </main>
    </Tabs>
  )
}

/** The server's name with the lime dot (the design's brand mark). */
function Brand() {
  return (
    <span className="inline-flex items-center gap-2.5 px-3.5 text-xl font-extrabold text-sidebar-foreground">
      <span aria-hidden="true" className="size-3 rounded-full bg-play" />Lanternwood Admin Panel
    </span>
  )
}
