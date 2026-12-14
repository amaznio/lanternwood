import { useEffect, useState } from 'react'
import { UNKNOWN_STATUS, type ServerStatus, type ServerStatusService } from '@/services/serverStatus'

/** The server's status, asked again every `everyMs` while the page is open; unknown until it answers, or if it can't. */
export function useServerStatus(service: ServerStatusService, everyMs = 30_000): ServerStatus {
  const [status, setStatus] = useState<ServerStatus>(UNKNOWN_STATUS)

  useEffect(() => {
    const controller = new AbortController()
    const ask = () => {
      service.fetch(controller.signal).then(setStatus, () => { if (!controller.signal.aborted) setStatus(UNKNOWN_STATUS) })
    }
    ask()
    const timer = setInterval(ask, everyMs)
    return () => { controller.abort(); clearInterval(timer) }
  }, [service, everyMs])

  return status
}
