import type { ServerStatus } from '@/services/serverStatus'

/** The lime dot and the number of players in the game; a dash when it isn't known. */
export function OnlineIndicator({ status }: { status: ServerStatus }) {
  const count = status.online === null ? '—' : String(status.online).padStart(3, '0')
  return (
    <span className="ui inline-flex items-center gap-2 text-foreground">
      <span aria-hidden="true" className="size-2.5 rounded-full bg-play" />
      <span className="font-mono font-normal">{count}</span> online
    </span>
  )
}
