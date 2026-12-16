import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { site } from '@/config/site.config'
import { navigation } from '@/content/home'
import type { ServerStatusService } from '@/services/serverStatus'
import { AccountProvider } from '@/hooks/useAccount'
import { NoSessionCache } from '@/services/sessionCache'
import { SIGNED_OUT, type AccountService, type Session } from '@/services/account'
import { HomePage } from './HomePage'

const accountOf = (session: Session): AccountService => ({ session: async () => session, login: async () => {}, register: async () => {}, logout: async () => {} })
const renderHome = (session: Session = SIGNED_OUT) =>
  render(<AccountProvider service={accountOf(session)} cache={new NoSessionCache()}><HomePage statusService={status} /></AccountProvider>)

const status: ServerStatusService = { fetch: async () => ({ online: 12, rates: { exp: 5, meso: 3, drop: 2 } }) }

describe('HomePage', () => {
  it('names the site from its config and links Play to the game', () => {
    renderHome()
    expect(screen.getAllByText(site.name).length).toBeGreaterThan(0)
    for (const link of screen.getAllByRole('link', { name: /^play/i })) expect(link).toHaveAttribute('href', site.links.play)
  })

  it('has a section for every in-page link in the navigation', () => {
    const { container } = renderHome()
    const anchors = navigation.flatMap((entry) => (entry.kind === 'link' ? [entry.href] : entry.items.map((item) => item.href))).filter((href) => href.startsWith('/#')).map((href) => href.slice(1))
    expect(anchors.length).toBeGreaterThan(0)
    for (const href of anchors) expect(container.querySelector(href)).not.toBeNull()
  })

  it('shows the online count once the status is known', async () => {
    renderHome()
    expect(await screen.findByText('012')).toBeInTheDocument()
  })

  it('has one main landmark and a heading for each section', () => {
    renderHome()
    const main = screen.getByRole('main')
    expect(within(main).getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(within(main).getAllByRole('heading', { level: 2 }).length).toBeGreaterThanOrEqual(5)
  })
})

describe('HomePage rates', () => {
  it("shows the server's own rates in the strip and the info table", async () => {
    renderHome()
    expect(await screen.findByText('5x')).toBeInTheDocument()
    expect(screen.getByText('5x / 3x / 2x')).toBeInTheDocument()
  })
})

describe('HomePage account', () => {
  it('offers to sign in, and to make an ID, to a visitor', async () => {
    renderHome()
    expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
    expect(screen.getByRole('link', { name: 'Make an ID' })).toHaveAttribute('href', '/register')
  })

  it('shows a signed-in player their last played character', async () => {
    renderHome({ in: true, name: 'adrian', character: { name: 'Mushmom', level: 42, job: 'Bowman', online: false, lastSeen: Date.now() - 3 * 3_600_000 } })
    expect(await screen.findByRole('heading', { name: 'Mushmom' })).toBeInTheDocument()
    expect(screen.getByText('Level 42 Bowman')).toBeInTheDocument()
    expect(screen.getByText('Last played 3 hours ago')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Welcome back, Mushmom.' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Make an ID' })).toBeNull()
  })

  it('tells a player with no character to make one in the game', async () => {
    renderHome({ in: true, name: 'adrian', character: null })
    expect(await screen.findByRole('heading', { name: 'No character yet' })).toBeInTheDocument()
  })
})
