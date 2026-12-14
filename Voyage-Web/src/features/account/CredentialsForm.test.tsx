import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AccountError } from '@/services/account'
import { CredentialsForm } from './CredentialsForm'

const setup = (onSubmit: (c: { name: string; password: string }) => Promise<void>) => {
  render(<CredentialsForm submitLabel="Go" passwordFor="current" onSubmit={onSubmit} />)
  return userEvent.setup()
}

describe('CredentialsForm', () => {
  it('sends the ID (trimmed) and the password', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = await setup(onSubmit)
    await user.type(screen.getByLabelText('ID'), ' adrian ')
    await user.type(screen.getByLabelText('Password'), 'secret1')
    await user.click(screen.getByRole('button', { name: 'Go' }))
    expect(onSubmit).toHaveBeenCalledWith({ name: 'adrian', password: 'secret1' })
  })

  it('shows what the server said, and lets the player try again', async () => {
    const user = await setup(vi.fn().mockRejectedValue(new AccountError('Wrong ID or password.')))
    await user.type(screen.getByLabelText('ID'), 'adrian')
    await user.type(screen.getByLabelText('Password'), 'nope')
    await user.click(screen.getByRole('button', { name: 'Go' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong ID or password.')
    expect(screen.getByRole('button', { name: 'Go' })).toBeEnabled()
  })
})
