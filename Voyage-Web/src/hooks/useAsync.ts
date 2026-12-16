import { useEffect, useState } from 'react'

/** Something being fetched: not here yet, here, or not to be had. */
export type Loaded<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'failed' }

/** Runs `load` when `deps` change (and drops the answer of a run a newer one has replaced). */
export function useAsync<T>(load: (signal: AbortSignal) => Promise<T>, deps: readonly unknown[]): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading' })
    load(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ status: 'ready', data }) },
      () => { if (!controller.signal.aborted) setState({ status: 'failed' }) },
    )
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return state
}
