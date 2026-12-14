import { useEffect } from 'react'
import { site } from '@/config/site.config'
import { AccountProvider } from '@/hooks/useAccount'
import { HttpAccountService, NoAccountService } from '@/services/account'
import { HttpServerStatusService, UnknownServerStatusService } from '@/services/serverStatus'
import { LoginPage } from '@/features/account/LoginPage'
import { RegisterPage } from '@/features/account/RegisterPage'
import { HomePage } from '@/pages/HomePage'

// One service of each for the life of the page: which one is the site's setting.
const statusService = site.statusUrl ? new HttpServerStatusService(site.statusUrl) : new UnknownServerStatusService()
const accountService = site.accountUrl ? new HttpAccountService(site.accountUrl) : new NoAccountService()

/** The site's pages are real addresses (the game server sends each to this page), so which one is the path. */
function Page() {
  switch (window.location.pathname.replace(/\/+$/, '')) {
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
