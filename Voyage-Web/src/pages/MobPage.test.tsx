import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AccountProvider } from '@/hooks/useAccount'
import { NoSessionCache } from '@/services/sessionCache'
import { MobPage } from './MobPage'
import { account, service } from '@/features/mobs/fixtures'

const renderPage = (mobId: number) =>
  render(<AccountProvider service={account} cache={new NoSessionCache()}><MobPage mobId={mobId} service={service} /></AccountProvider>)

describe('MobPage', () => {
  it('shows what the monster drops, with the quantity and the chance, and the maps it is on', async () => {
    renderPage(2)
    expect(await screen.findByRole('heading', { level: 1, name: 'Snail' })).toBeInTheDocument()
    expect(await screen.findByText('Snail Shell')).toBeInTheDocument()
    expect(screen.getByText('60%')).toBeInTheDocument()
    expect(screen.getByText('4\u20136')).toBeInTheDocument()
    expect(screen.getByText('Maple Road: Snail Hunting Ground I')).toBeInTheDocument()
  })

  it('says so when there is no such monster, and links back to the list', async () => {
    renderPage(999)
    expect(await screen.findByText(/no such monster/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to all mobs/i })).toHaveAttribute('href', '/mobs')
  })
})
