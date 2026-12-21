import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { readAuthSession } from '../features/auth/supabaseAuth'
import { fetchCloudVault } from '../features/sync/cloudVaultService'

const signedInSession = {
  access_token: 'test-token-longer-than-ten',
  refresh_token: 'test-refresh-longer-than-ten',
  expires_at: 4102444800,
  user: { id: '11111111-1111-4111-8111-111111111111', email: 'demo@example.com' },
}

vi.mock('../features/auth/supabaseAuth', () => ({
  configuredAuth: () => ({
    url: 'https://example.supabase.co',
    publishableKey: 'sb_publishable_demo',
  }),
  readAuthSession: vi.fn(() => null),
  validateRemoteSession: vi.fn(() => Promise.resolve(signedInSession)),
  getFreshSession: vi.fn(() => Promise.resolve(signedInSession)),
}))

vi.mock('../features/sync/cloudVaultService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../features/sync/cloudVaultService')>()),
  fetchCloudVault: vi.fn(() => Promise.resolve(null)),
}))

vi.mock('../features/sync/CloudVaultPanel', () => ({
  CloudVaultPanel: () => <div>Painel do cofre</div>,
}))

vi.mock('../features/auth/CloudAccountPanel', () => ({
  CloudAccountPanel: ({
    onAuthenticated,
  }: {
    onAuthenticated: (s: typeof signedInSession) => void
  }) => (
    <button type="button" onClick={() => onAuthenticated(signedInSession)}>
      Criar conta
    </button>
  ),
}))

describe('entrada com conta online', () => {
  beforeEach(() => {
    vi.mocked(readAuthSession).mockReturnValue(null)
  })

  it('mostra criar conta antes de abrir ou carregar o orçamento', () => {
    render(<App />)
    expect(
      screen.getByRole('heading', { name: 'O teu dinheiro, com propósito.' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Criar conta' })).toBeInTheDocument()
    expect(
      screen.queryByRole('navigation', { name: 'Navegação principal' }),
    ).not.toBeInTheDocument()
  })

  function signIn() {
    render(<App />)
    vi.mocked(readAuthSession).mockReturnValue(signedInSession)
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
  }

  it('depois de criar conta, sem cofre na nuvem, mostra o primeiro acesso', async () => {
    vi.mocked(fetchCloudVault).mockResolvedValue(null)
    signIn()
    expect(await screen.findByRole('button', { name: 'Começar' })).toBeInTheDocument()
  })

  it('com cofre na nuvem, oferece recuperar os dados antes de criar um orçamento novo', async () => {
    vi.mocked(fetchCloudVault).mockResolvedValue({
      user_id: signedInSession.user.id,
      revision: 3,
      ciphertext: '{}',
    })
    signIn()
    expect(await screen.findByRole('heading', { name: 'Bem-vindo de volta!' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Começar' })).not.toBeInTheDocument()
  })

  it('se não der para verificar a nuvem, não começa uma configuração nova', async () => {
    vi.mocked(fetchCloudVault).mockRejectedValue(new Error('sem rede'))
    signIn()
    expect(
      await screen.findByRole('heading', { name: 'Não conseguimos verificar os teus dados' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Começar' })).not.toBeInTheDocument()
  })
})
