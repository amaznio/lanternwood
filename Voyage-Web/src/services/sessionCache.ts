import { SIGNED_OUT, parseSession, type Session } from './account'

/** Where the page keeps the last session it knew, so the next load can start from it. */
export interface SessionCache {
  read(): Session
  write(session: Session): void
}

/**
 * The browser's local storage. What it holds is only what the page shows anyway (the ID and the last character), and it
 * is emptied when the player signs out. It is a first guess: the server's answer replaces it a moment later.
 */
export class LocalStorageSessionCache implements SessionCache {
  constructor(private readonly key = 'session') {}

  read(): Session {
    try {
      const stored = window.localStorage.getItem(this.key)
      return stored ? parseSession(JSON.parse(stored)) : SIGNED_OUT
    } catch {
      return SIGNED_OUT
    }
  }

  write(session: Session): void {
    try {
      if (session.in) window.localStorage.setItem(this.key, JSON.stringify(session))
      else window.localStorage.removeItem(this.key)
    } catch {
      // storage can be full or switched off: the page just starts from signed out next time
    }
  }
}

/** For when nothing should be kept (and for tests that want no storage). */
export class NoSessionCache implements SessionCache {
  read(): Session { return SIGNED_OUT }
  write(): void {}
}
