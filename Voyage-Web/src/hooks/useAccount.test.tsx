import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SIGNED_OUT, type AccountService, type Session } from '@/services/account'
import type { SessionCache } from '@/services/sessionCache'
import { AccountProvider, useAccount } from './useAccount'

const signedIn: Session = { in: true, name: 'adrian', character: null }
const service = (answer: () => Promise<Session>): AccountService => ({ session: answer, login: async () => {}, register: async () => {}, logout: async () => {} })
const memory = (start: Session): SessionCache & { kept: Session } => ({ kept: start, read() { return this.kept }, write(s) { this.kept = s } })

function Who() {
  const { session } = useAccount()
  return <p>{session.in ? session.name : 'visitor'}</p>
}
const show = (answer: () => Promise<Session>, cache: SessionCache) =>
  render(<AccountProvider service={service(answer)} cache={cache}><Who /></AccountProvider>)

describe('AccountProvider', () => {
  it('starts from the cached session, before the server has answered', () => {
    show(() => new Promise(() => {}), memory(signedIn))
    expect(screen.getByText('adrian')).toBeInTheDocument()
  })

  it("replaces it with the server's answer, and keeps that", async () => {
    const cache = memory(signedIn)
    show(async () => SIGNED_OUT, cache)
    await waitFor(() => expect(screen.getByText('visitor')).toBeInTheDocument())
    expect(cache.kept).toEqual(SIGNED_OUT)
  })

  it('keeps showing the cached session when the server cannot be asked', async () => {
    const cache = memory(signedIn)
    show(async () => { throw new Error('down') }, cache)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.getByText('adrian')).toBeInTheDocument()
    expect(cache.kept).toEqual(signedIn)
  })
})
