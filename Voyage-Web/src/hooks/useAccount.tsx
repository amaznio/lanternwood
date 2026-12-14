import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AccountService, Session } from '@/services/account'
import { LocalStorageSessionCache, type SessionCache } from '@/services/sessionCache'

interface AccountState {
  session: Session
  service: AccountService
  /** Asks the server who is signed in again, after signing in or out. */
  refresh: () => Promise<void>
}

const AccountContext = createContext<AccountState | null>(null)

// One cache for the life of the page, unless a test gives another.
const browserCache = new LocalStorageSessionCache()

interface AccountProviderProps {
  service: AccountService
  /** Where the last known session is kept; the page starts from it so a reload does not flash the visitor view. */
  cache?: SessionCache
  children: ReactNode
}

/** Holds who is signed in for the whole page. The service is given to it, so a test can pass a fake. */
export function AccountProvider({ service, cache = browserCache, children }: AccountProviderProps) {
  // the first render is the last known session; the server's answer corrects it a moment later
  const [session, setSession] = useState<Session>(() => cache.read())

  const refresh = useCallback(async () => {
    try {
      const known = await service.session()
      cache.write(known)
      setSession(known)
    } catch {
      // the server could not be asked: keep showing what we had rather than signing the player out on screen
    }
  }, [service, cache])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the first ask on mount
    void refresh()
  }, [refresh])

  const value = useMemo(() => ({ session, service, refresh }), [session, service, refresh])
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
}

export function useAccount(): AccountState {
  const value = useContext(AccountContext)
  if (!value) throw new Error('useAccount needs an AccountProvider above it.')
  return value
}
