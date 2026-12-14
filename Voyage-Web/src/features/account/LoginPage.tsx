import { useAccount } from '@/hooks/useAccount'
import { AuthPage } from './AuthPage'
import { CredentialsForm } from './CredentialsForm'

export function LoginPage() {
  const { service, refresh } = useAccount()
  return (
    <AuthPage title="Sign in" lede="Welcome back." alternative={<>New here? <a className="underline underline-offset-4" href="/register">Make an ID</a></>}>
      <CredentialsForm
        submitLabel="Sign in"
        passwordFor="current"
        onSubmit={async (credentials) => { await service.login(credentials); await refresh() }}
      />
    </AuthPage>
  )
}
