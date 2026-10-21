import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { readAuthSession } from '../features/auth/supabaseAuth'

const signedInSession = {
  access_token: 'test-token-longer-than-ten',
  refresh_token: 'test-refresh-longer-than-ten',
  expires_at: 4102444800,
  user: { id: '11111111-1111-4111-8111-111111111111', email: 'demo@example.com' },
}

vi.mock('../features/auth/supabaseAuth', () => ({
  configuredAuth: () => ({ url: 'https://example.supabase.co', publishableKey: 'sb_publishable_demo' }),
  readAuthSession: vi.fn(() => null),
  validateRemoteSession: vi.fn(async () => signedInSession),
  getFreshSession: vi.fn(async () => signedInSession),
}))

vi.mock('../features/auth/CloudAccountPanel', () => ({
  CloudAccountPanel: ({ onAuthenticated }: { onAuthenticated: (s: typeof signedInSession) => void }) =>
    <button type="button" onClick={() => onAuthenticated(signedInSession)}>Criar conta</button>,
}))

describe('entrada com conta online', () => {
  beforeEach(() => {
    vi.mocked(readAuthSession).mockReturnValue(null)
  })

  it('mostra criar conta antes de abrir ou carregar o orçamento', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'O teu dinheiro, com propósito.' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Criar conta' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Navegação principal' })).not.toBeInTheDocument()
  })

  it('depois de criar conta mostra o primeiro acesso à base isolada da conta', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    expect(await screen.findByRole('button', { name: 'Começar' })).toBeInTheDocument()
  })
})
