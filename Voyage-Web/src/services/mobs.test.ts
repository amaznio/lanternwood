import { describe, expect, it } from 'vitest'
import { parseDrops, parseMobs } from './mobs'

describe('parseMobs', () => {
  it('reads the list the server sends', () => {
    const mobs = parseMobs({ mobs: [{ id: 2, name: 'Snail', level: 1, boss: false, maps: [{ id: 40, name: 'Maple Road: Snail Hunting Ground I', count: 40 }] }] })
    expect(mobs).toEqual([{ id: 2, name: 'Snail', level: 1, boss: false, spawns: [{ mapId: 40, map: 'Maple Road: Snail Hunting Ground I', count: 40 }] }])
  })

  it('drops what is not a monster and survives an answer of another shape', () => {
    expect(parseMobs({ mobs: [{ id: 0, name: 'x' }, { id: 3 }, 'no', { id: 4, name: 'Pig' }] }).map((m) => m.id)).toEqual([4])
    expect(parseMobs('nope')).toEqual([])
    expect(parseMobs(null)).toEqual([])
  })
})

describe('parseDrops', () => {
  it('reads a monster\'s drops, a count of one when none is given', () => {
    expect(parseDrops({ drops: [{ item: 0, name: 'Mesos', chance: 400000, min: 4, max: 6, quest: false }, { item: 4000001, name: 'Snail Shell', chance: 600000 }] })).toEqual([
      { item: 0, name: 'Mesos', chance: 400000, min: 4, max: 6, quest: false },
      { item: 4000001, name: 'Snail Shell', chance: 600000, min: 1, max: 1, quest: false },
    ])
  })
})
