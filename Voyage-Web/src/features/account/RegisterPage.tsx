import { useAccount } from '@/hooks/useAccount'
import { AuthPage } from './AuthPage'
import { CredentialsForm } from './CredentialsForm'

export function RegisterPage() {
  const { service, refresh } = useAccount()
  return (
    <AuthPage title="Make an ID" lede="It takes a minute. Then pick a class in the game." alternative={<>Already have an ID? <a className="underline underline-offset-4" href="/login">Sign in</a></>}>
      <CredentialsForm
        submitLabel="Make my ID"
        passwordFor="new"
        hints={{ name: '4 to 12 letters and numbers.', password: '6 to 12 characters: the game takes 12 at most.' }}
        onSubmit={async (credentials) => { await service.register(credentials); await refresh() }}
      />
    </AuthPage>
  )
}
