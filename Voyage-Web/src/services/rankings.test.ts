import { describe, expect, it } from 'vitest'
import { parseRankings } from './rankings'

describe('parseRankings', () => {
  it('reads the characters the server sends and drops what is not one', () => {
    const rows = parseRankings({ characters: [{ rank: 1, name: 'Saurus', level: 30, exp: 5, job: 'Thief', fame: 2, online: true }, { rank: 0, name: 'x' }, { rank: 2 }, 'no'] })
    expect(rows).toEqual([{ rank: 1, name: 'Saurus', level: 30, exp: 5, job: 'Thief', fame: 2, online: true }])
    expect(parseRankings(null)).toEqual([])
  })

  it('reads a character\'s look, and has none when the server sends no usable one', () => {
    const [a, b] = parseRankings({ characters: [{ rank: 1, name: 'A', look: { skin: 0, hair: 30020, face: 20002, gender: 1, equips: [1040006, 'x'] } }, { rank: 2, name: 'B', look: 'no' }] })
    expect(a?.look).toEqual({ skin: 0, hair: 30020, face: 20002, gender: 1, equips: [1040006] })
    expect(b?.look).toBeUndefined()
  })
})
