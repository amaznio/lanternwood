import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { LinkButton } from '@/components/ui/link-button'
import { useAccount } from '@/hooks/useAccount'

/** The header's account part: "Sign in" for a visitor, the ID and "Sign out" for a player. */
export function AccountMenu({ stacked = false }: { stacked?: boolean }) {
  const { session, service, refresh } = useAccount()
  const [busy, setBusy] = useState(false)

  if (!session.in) return <LinkButton href="/login" variant={stacked ? 'outline' : 'ghost'} size={stacked ? 'default' : 'sm'} className={stacked ? 'w-full' : undefined}>Sign in</LinkButton>

  async function signOut() {
    setBusy(true)
    try { await service.logout() } finally { await refresh(); setBusy(false) }
  }
  return (
    <div className={stacked ? 'flex flex-col gap-3' : 'flex items-center gap-3'}>
      <span className="ui text-foreground">{session.name}</span>
      <Button variant="outline" size={stacked ? 'default' : 'sm'} disabled={busy} onClick={signOut}>Sign out</Button>
    </div>
  )
}
