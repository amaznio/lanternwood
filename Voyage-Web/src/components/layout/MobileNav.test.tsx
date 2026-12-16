import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { AccountProvider } from '@/hooks/useAccount'
import { navigation } from '@/content/home'
import { SIGNED_OUT, type AccountService } from '@/services/account'
import { NoSessionCache } from '@/services/sessionCache'
import { MobileNav } from './MobileNav'

const account: AccountService = { session: async () => SIGNED_OUT, login: async () => {}, register: async () => {}, logout: async () => {} }
const renderNav = () => render(<AccountProvider service={account} cache={new NoSessionCache()}><MobileNav entries={navigation} /></AccountProvider>)

describe('MobileNav', () => {
  it('keeps the links shut away until the menu button is pressed', async () => {
    renderNav()
    expect(screen.queryByRole('link', { name: 'Features' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }))
    expect(await screen.findByRole('link', { name: 'Features' })).toHaveAttribute('href', '/#features')
    expect(screen.getByRole('link', { name: 'Mobs' })).toHaveAttribute('href', '/mobs')
  })

  it('closes when a link is chosen (a link to this page does not reload it)', async () => {
    renderNav()
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Gameplay' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes on Escape', async () => {
    renderNav()
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }))
    await screen.findByRole('dialog')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
