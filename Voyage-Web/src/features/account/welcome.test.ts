import { describe, expect, it } from 'vitest'
import type { LastCharacter } from '@/services/account'
import { welcomeFor } from './welcome'

const character = (over: Partial<LastCharacter> = {}): LastCharacter => ({ name: 'Mushmom', level: 42, job: 'Bowman', online: false, ...over })
const signedIn = (c: LastCharacter | null) => ({ in: true as const, name: 'adrian', character: c })

describe('welcomeFor', () => {
  it("greets a returning player by their character's name", () => {
    expect(welcomeFor(signedIn(character())).title).toBe('Welcome back, Mushmom.')
  })

  it('says so when the character is already in the game', () => {
    const { title, lede } = welcomeFor(signedIn(character({ online: true })))
    expect(title).toBe("You're already in, Mushmom.")
    expect(lede).toContain('Mushmom is in the game right now')
  })

  it('welcomes a player with no character by their ID', () => {
    expect(welcomeFor(signedIn(null)).title).toBe('Welcome, adrian.')
  })
})
