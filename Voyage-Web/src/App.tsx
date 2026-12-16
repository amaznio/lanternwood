import { useEffect } from 'react'
import { site } from '@/config/site.config'
import { AccountProvider } from '@/hooks/useAccount'
import { HttpAccountService, NoAccountService } from '@/services/account'
import { HttpItemService, NoItemService } from '@/services/items'
import { HttpRankingService, NoRankingService } from '@/services/rankings'
import { HttpMobService, NoMobService } from '@/services/mobs'
import { HttpServerStatusService, UnknownServerStatusService } from '@/services/serverStatus'
import { LoginPage } from '@/features/account/LoginPage'
import { RegisterPage } from '@/features/account/RegisterPage'
import { HomePage } from '@/pages/HomePage'
import { HighscoresPage } from '@/pages/HighscoresPage'
import { ItemPage } from '@/pages/ItemPage'
import { ItemsPage } from '@/pages/ItemsPage'
import { MobPage } from '@/pages/MobPage'
import { MobsPage } from '@/pages/MobsPage'

// One service of each for the life of the page: which one is the site's setting.
const statusService = site.statusUrl ? new HttpServerStatusService(site.statusUrl) : new UnknownServerStatusService()
const accountService = site.accountUrl ? new HttpAccountService(site.accountUrl) : new NoAccountService()
const mobService = site.mobsUrl ? new HttpMobService(site.mobsUrl) : new NoMobService()
const rankingService = site.rankingsUrl ? new HttpRankingService(site.rankingsUrl) : new NoRankingService()
const itemService = site.itemsUrl ? new HttpItemService(site.itemsUrl) : new NoItemService()

/** The site's pages are real addresses (the game server sends each to this page), so which one is the path. */
function Page() {
  const path = window.location.pathname.replace(/\/+$/, '')
  if (path === '/mobs') return <MobsPage service={mobService} />
  const mobId = /^\/mobs\/(\d{1,8})$/.exec(path)?.[1]
  if (mobId) return <MobPage mobId={Number(mobId)} service={mobService} />
  if (path === '/highscores') return <HighscoresPage service={rankingService} />
  if (path === '/items') return <ItemsPage service={itemService} />
  const itemId = /^\/items\/(\d{1,8})$/.exec(path)?.[1]
  if (itemId) return <ItemPage itemId={Number(itemId)} service={itemService} mobs={mobService} />
  switch (path) {
    case '/login': return <LoginPage />
    case '/register': return <RegisterPage />
    default: return <HomePage statusService={statusService} />
  }
}

export default function App() {
  useEffect(() => {
    document.title = site.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', site.description)
  }, [])
  return (
    <AccountProvider service={accountService}>
      <Page />
    </AccountProvider>
  )
}
