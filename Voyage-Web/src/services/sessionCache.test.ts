import { beforeEach, describe, expect, it } from 'vitest'
import { SIGNED_OUT, type Session } from './account'
import { LocalStorageSessionCache } from './sessionCache'

const signedIn: Session = { in: true, name: 'adrian', character: { name: 'Mushmom', level: 42, job: 'Bowman', online: false } }

describe('LocalStorageSessionCache', () => {
  beforeEach(() => window.localStorage.clear())

  it('gives back what it was given', () => {
    const cache = new LocalStorageSessionCache('test')
    cache.write(signedIn)
    expect(new LocalStorageSessionCache('test').read()).toEqual(signedIn)
  })

  it('forgets on sign out', () => {
    const cache = new LocalStorageSessionCache('test')
    cache.write(signedIn)
    cache.write(SIGNED_OUT)
    expect(cache.read()).toEqual(SIGNED_OUT)
    expect(window.localStorage.getItem('test')).toBeNull()
  })

  it('ignores a damaged entry', () => {
    window.localStorage.setItem('test', '{not json')
    expect(new LocalStorageSessionCache('test').read()).toEqual(SIGNED_OUT)
    window.localStorage.setItem('test', JSON.stringify({ in: true }))
    expect(new LocalStorageSessionCache('test').read()).toEqual(SIGNED_OUT)
  })
})
