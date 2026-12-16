import { describe, expect, it } from 'vitest'
import { parseItem, parseItems } from './items'

describe('parseItems', () => {
  it('reads the list the server sends and drops what is not an item', () => {
    const items = parseItems({ items: [{ id: 1302000, name: 'Sword', kind: 'Equip', type: 'One-handed sword', level: 0, mobs: 2, shops: 6 }, { id: 0, name: 'x' }, { id: 5 }, 'no'] })
    expect(items).toEqual([{ id: 1302000, name: 'Sword', kind: 'Equip', type: 'One-handed sword', level: 0, mobs: 2, shops: 6 }])
    expect(parseItems(null)).toEqual([])
  })
})

describe('parseItem', () => {
  it('reads an item with its stats and where it comes from', () => {
    const item = parseItem({
      id: 1302000, name: 'Sword', kind: 'Equip', type: 'One-handed sword', description: '', slots: 7, price: null, cash: false, quest: false,
      stats: [{ label: 'Weapon attack', value: 17 }], requires: { level: 10, str: 0, dex: 0, int: 0, luk: 0, fame: 0, jobs: 'Warrior' },
      drops: [{ mob: 2, name: 'Snail', level: 1, chance: 700, min: 1, max: 1, quest: false }], shops: [{ npc: 20, name: 'Sid', price: 50 }],
    })
    expect(item?.stats).toEqual([{ label: 'Weapon attack', value: 17 }])
    expect(item?.requires?.jobs).toBe('Warrior')
    expect(item?.drops[0]).toEqual({ mobId: 2, mob: 'Snail', mobLevel: 1, chance: 700, min: 1, max: 1, quest: false })
    expect(item?.shops[0]).toEqual({ npcId: 20, npc: 'Sid', price: 50 })
    expect(item?.slots).toBe(7)
    expect(item?.price).toBeNull()
  })

  it('has no requirements for an item that needs none to be told of, and is null for a reply of another shape', () => {
    expect(parseItem({ id: 4000001, name: 'Snail Shell', requires: {}, stats: [], drops: [], shops: [] })?.requires).toBeNull()
    expect(parseItem({ error: 'There is no such item.' })).toBeNull()
  })
})
