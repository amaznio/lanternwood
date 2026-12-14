import { afterEach, describe, expect, it, vi } from 'vitest'
import { AccountError, HttpAccountService } from './account'

const reply = (status: number, body: unknown) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))
afterEach(() => vi.unstubAllGlobals())

describe('HttpAccountService', () => {
  const service = new HttpAccountService('/api/account')

  it('reads who is signed in, with the character', async () => {
    reply(200, { in: true, name: 'adrian', character: { name: 'Mushmom', level: 3, job: 'Beginner', online: false } })
    expect(await service.session()).toMatchObject({ in: true, name: 'adrian', character: { name: 'Mushmom' } })
  })

  it('treats an answer that is not a session as signed out', async () => {
    reply(200, { in: 'yes' })
    expect(await service.session()).toEqual({ in: false })
  })

  it('does not call a failing server "signed out"', async () => {
    reply(503, {})
    await expect(service.session()).rejects.toThrow(AccountError)
  })

  it("turns the server's refusal into words for the player", async () => {
    reply(409, { error: 'That ID is taken.' })
    await expect(service.register({ name: 'adrian', password: 'secret1' })).rejects.toThrow(new AccountError('That ID is taken.'))
  })

  it('says so when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('network') }))
    await expect(service.login({ name: 'a', password: 'b' })).rejects.toThrow('Could not reach the server')
  })
})
