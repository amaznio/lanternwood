import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { AccountProvider } from '@/hooks/useAccount'
import { account, service } from '@/features/mobs/fixtures'
import { NoSessionCache } from '@/services/sessionCache'
import { MobsPage } from './MobsPage'

const renderPage = () => render(<AccountProvider service={account} cache={new NoSessionCache()}><MobsPage service={service} /></AccountProvider>)

describe('MobsPage', () => {
  it('lists every monster with its level and the maps it is on, with how many of it each has', async () => {
    renderPage()
    const row = (await screen.findByRole('link', { name: 'Orange Mushroom' })).closest('tr')!
    expect(within(row).getByText('8')).toBeInTheDocument()
    expect(within(row).getByText(/Mushroom Garden ×15/)).toBeInTheDocument()
    expect(within(row).getByText('and 1 more')).toBeInTheDocument()
  })

  it('links each monster to its own page', async () => {
    renderPage()
    expect(await screen.findByRole('link', { name: 'Snail' })).toHaveAttribute('href', '/mobs/2')
    expect(screen.getByRole('link', { name: 'Orange Mushroom' })).toHaveAttribute('href', '/mobs/9')
  })

  it('narrows the list by name', async () => {
    renderPage()
    await userEvent.type(await screen.findByRole('searchbox'), 'mush')
    expect(screen.queryByRole('link', { name: 'Snail' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Orange Mushroom' })).toBeInTheDocument()
  })
})
