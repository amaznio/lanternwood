/** What the game needs to draw a character: the body, hair and face, and the ids of what it wears. */
export interface CharacterLookData {
  skin: number
  hair: number
  face: number
  gender: number
  equips: number[]
}

/** The character a player played last, as the game server describes it. */
export interface LastCharacter {
  name: string
  level: number
  job: string
  online: boolean
  /** When it last left the game, in milliseconds; absent while it is in the game or has never been. */
  lastSeen?: number | null
  look?: CharacterLookData
}

/** Who is signed in, if anyone. */
export type Session = { in: false } | { in: true; name: string; character: LastCharacter | null }

export const SIGNED_OUT: Session = { in: false }

/** A session as the account address (or the cache) gave it, or signed out when it isn't one. */
export function parseSession(body: unknown): Session {
  if (typeof body !== 'object' || body === null || (body as { in?: unknown }).in !== true) return SIGNED_OUT
  const { name, character } = body as { name?: unknown; character?: LastCharacter | null }
  return typeof name === 'string' ? { in: true, name, character: character ?? null } : SIGNED_OUT
}

/** Why a sign-in or a new ID didn't work, in words for the player. */
export class AccountError extends Error {}

export interface Credentials {
  name: string
  password: string
}

/** What the page can ask of an account. The page depends on this, not on how it is kept (see HttpAccountService). */
export interface AccountService {
  session(signal?: AbortSignal): Promise<Session>
  login(credentials: Credentials): Promise<void>
  register(credentials: Credentials): Promise<void>
  logout(): Promise<void>
}

/** The accounts of the game server, reached at `baseUrl` (Voyage-Client passes them on at /api/account). */
export class HttpAccountService implements AccountService {
  constructor(private readonly baseUrl: string) {}

  async session(signal?: AbortSignal): Promise<Session> {
    const response = await fetch(`${this.baseUrl}/me`, { signal, credentials: 'same-origin' })
    // (the server could not be reached or failed: not the same as being signed out, so the caller keeps what it had)
    if (!response.ok) throw new AccountError('The server did not answer.')
    return parseSession(await response.json())
  }

  login(credentials: Credentials) {
    return this.post('login', credentials)
  }

  register(credentials: Credentials) {
    return this.post('register', credentials)
  }

  logout() {
    return this.post('logout', {})
  }

  private async post(action: string, body: object): Promise<void> {
    let response: Response
    try {
      response = await fetch(`${this.baseUrl}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(body),
      })
    } catch {
      throw new AccountError('Could not reach the server. Try again in a moment.')
    }
    if (response.ok) return
    const reply: unknown = await response.json().catch(() => null)
    const message = typeof reply === 'object' && reply !== null ? (reply as { error?: unknown }).error : null
    throw new AccountError(typeof message === 'string' ? message : 'Something went wrong. Try again.')
  }
}

/** Used when the site has no account address: nobody can sign in. */
export class NoAccountService implements AccountService {
  async session() { return SIGNED_OUT }
  async login(): Promise<void> { throw new AccountError('Signing in is not available right now.') }
  async register(): Promise<void> { throw new AccountError('Making an ID is not available right now.') }
  async logout() {}
}
