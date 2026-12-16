import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/primitives/FormField'
import { AccountError, type Credentials } from '@/services/account'

interface CredentialsFormProps {
  submitLabel: string
  /** Sets the password field up for a new password (the browser may suggest one) or an existing one. */
  passwordFor: 'new' | 'current'
  /** What each field says about itself. */
  hints?: { name?: string; password?: string }
  onSubmit: (credentials: Credentials) => Promise<void>
}

/** An ID and a password, sent to `onSubmit`; what it throws is shown to the player. It knows nothing of which page it is on. */
export function CredentialsForm({ submitLabel, passwordFor, hints, onSubmit }: CredentialsFormProps) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setError(null)
    try {
      await onSubmit({ name: String(data.get('name') ?? '').trim(), password: String(data.get('password') ?? '') })
    } catch (failure) {
      setError(failure instanceof AccountError ? failure.message : 'Something went wrong. Try again.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <FormField label="ID" name="name" autoComplete="username" maxLength={12} required autoCapitalize="none" spellCheck={false} hint={hints?.name} />
      <FormField label="Password" name="password" type="password" autoComplete={passwordFor === 'new' ? 'new-password' : 'current-password'} maxLength={12} required hint={hints?.password} />
      {error && <p role="alert" className="ui text-destructive">{error}</p>}
      <Button type="submit" variant="play" size="lg" disabled={busy} className="w-full sm:w-auto sm:self-start">{busy ? 'One moment…' : submitLabel}</Button>
    </form>
  )
}
