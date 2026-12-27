import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CloudAccountPanel } from './CloudAccountPanel'
import { AccountExistsError, createAccount } from './supabaseAuth'
import { QuickStartStep } from '../onboarding/QuickStartStep'

vi.mock('./supabaseAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./supabaseAuth')>()),
  configuredAuth: () => ({
    url: 'https://example.supabase.co',
    publishableKey: 'sb_publishable_test',
  }),
  readAuthSession: () => null,
  validateRemoteSession: vi.fn(),
  createAccount: vi.fn(),
  getFreshSession: vi.fn(),
  requestPasswordRecovery: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

describe('primeiro acesso mais claro (v2.8)', () => {
  it('criar conta e entrar são ecrãs separados, sem separadores misturados', () => {
    render(<CloudAccountPanel initialMode="signup" hidePreview />)
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Criar conta' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Criar conta' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Entrar' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Já tenho conta' }))
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Criar conta' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ainda não tenho conta' }))
    expect(screen.getByRole('heading', { name: 'Criar conta' })).toBeInTheDocument()
  })

  it('oculta a palavra-passe por defeito e volta a ocultá-la ao mudar de ecrã', () => {
    render(<CloudAccountPanel initialMode="signup" hidePreview />)
    expect(screen.getByLabelText('Palavra-passe')).toHaveAttribute('type', 'password')
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar palavra-passe' }))
    expect(screen.getByLabelText('Palavra-passe')).toHaveAttribute('type', 'text')
    fireEvent.click(screen.getByRole('button', { name: 'Já tenho conta' }))
    expect(screen.getByLabelText('Palavra-passe')).toHaveAttribute('type', 'password')
    expect(screen.getByRole('button', { name: 'Mostrar palavra-passe' })).toBeInTheDocument()
  })

  it('criar conta com um e-mail que já existe leva a «Entrar» e explica, sem criar nada', async () => {
    vi.mocked(createAccount).mockRejectedValue(new AccountExistsError())
    render(<CloudAccountPanel initialMode="signup" hidePreview />)
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'ola@example.com' } })
    fireEvent.change(screen.getByLabelText('Palavra-passe'), {
      target: { value: 'uma-senha-longa-1' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/já tem uma conta/)
    expect(screen.getByRole('status')).toHaveTextContent(/Esqueci a palavra-passe/)
    expect(screen.getByLabelText('E-mail')).toHaveValue('ola@example.com')
    expect(screen.getByRole('button', { name: 'Esqueci a palavra-passe' })).toBeInTheDocument()
  })

  it('permite recuperar acesso sem solicitar a palavra-passe antiga', () => {
    render(<CloudAccountPanel initialMode="signin" hidePreview />)
    fireEvent.click(screen.getByRole('button', { name: 'Esqueci a palavra-passe' }))
    expect(screen.getByRole('heading', { name: 'Recuperar acesso' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Palavra-passe')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar instruções' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar ao login' }))
    expect(screen.getByLabelText('Palavra-passe')).toBeInTheDocument()
  })

  it('explica a protecção online sem prometer funcionalidades futuras que já existem', () => {
    render(<QuickStartStep onBack={vi.fn()} onFinish={vi.fn()} saving={false} error={null} />)
    expect(screen.getByText(/Depois, em Configurações, podes activar/)).toBeInTheDocument()
    expect(screen.queryByText(/disponibilizado numa fase posterior/)).not.toBeInTheDocument()
  })
})
