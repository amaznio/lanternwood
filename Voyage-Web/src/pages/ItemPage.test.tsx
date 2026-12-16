import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AccountProvider } from '@/hooks/useAccount'
import { SIGNED_OUT, type AccountService } from '@/services/account'
import { NoSessionCache } from '@/services/sessionCache'
import type { ItemDetail, ItemService } from '@/services/items'
import { NoMobService } from '@/services/mobs'
import { ItemPage } from './ItemPage'

const account: AccountService = { session: async () => SIGNED_OUT, login: async () => {}, register: async () => {}, logout: async () => {} }
const sword: ItemDetail = {
  id: 1302000, name: 'Sword', kind: 'Equip', type: 'One-handed sword', description: 'A plain blade.', slots: 7, price: null, cash: false, quest: false,
  stats: [{ label: 'Weapon attack', value: 17 }], requires: { level: 10, str: 0, dex: 0, int: 0, luk: 0, fame: 0, jobs: 'Warrior' },
  drops: [{ mobId: 2, mob: 'Snail', mobLevel: 1, chance: 700, min: 1, max: 1, quest: false }], shops: [{ npcId: 20, npc: 'Sid', price: 50 }],
}
const service = (item: ItemDetail | null): ItemService => ({ list: async () => [], info: async () => item, iconUrl: (id) => `/icon?id=${id}`, npcImageUrl: (id) => `/npc?id=${id}` })
const renderPage = (item: ItemDetail | null) => render(<AccountProvider service={account} cache={new NoSessionCache()}><ItemPage itemId={1302000} service={service(item)} mobs={new NoMobService()} /></AccountProvider>)

describe('ItemPage', () => {
  it('shows the stats and needs, and the monsters and shops it comes from', async () => {
    renderPage(sword)
    expect(await screen.findByRole('heading', { name: 'Sword' })).toBeInTheDocument()
    expect(screen.getByText('+17')).toBeInTheDocument()
    expect(screen.getByText('Warrior')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Snail' })).toHaveAttribute('href', '/mobs/2')
    expect(screen.getByText('Sid')).toBeInTheDocument()
    expect(screen.getByText('0.07%')).toBeInTheDocument()
  })

  it('says so when there is no such item', async () => {
    renderPage(null)
    expect(await screen.findByRole('alert')).toHaveTextContent('There is no such item.')
  })
})
