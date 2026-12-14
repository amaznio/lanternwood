import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ServerStatusService } from '@/services/serverStatus'
import { useServerStatus } from './useServerStatus'

const answering = (online: number | null): ServerStatusService => ({ fetch: async () => ({ online, rates: null }) })
const failing: ServerStatusService = { fetch: async () => { throw new Error('down') } }

describe('useServerStatus', () => {
  it('is unknown until the service answers, then shows its answer', async () => {
    const { result } = renderHook(() => useServerStatus(answering(7), 60_000))
    expect(result.current.online).toBeNull()
    await waitFor(() => expect(result.current.online).toBe(7))
  })

  it('stays unknown when the service fails', async () => {
    const { result } = renderHook(() => useServerStatus(failing, 60_000))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(result.current.online).toBeNull()
  })
})
