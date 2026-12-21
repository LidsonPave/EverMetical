import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CloudAccountPanel } from './CloudAccountPanel'
import { QuickStartStep } from '../onboarding/QuickStartStep'

vi.mock('./supabaseAuth', () => ({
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
  it('distingue criar conta de entrar sem confundir o botão de envio', () => {
    render(<CloudAccountPanel initialMode="signup" hidePreview />)
    expect(screen.getByRole('tab', { name: 'Criar conta' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Criar conta' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Entrar' }))
    expect(screen.getByRole('tab', { name: 'Entrar' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
  })

  it('oculta a palavra-passe por defeito e volta a ocultá-la ao mudar de ecrã', () => {
    render(<CloudAccountPanel initialMode="signup" hidePreview />)
    expect(screen.getByLabelText('Palavra-passe')).toHaveAttribute('type', 'password')
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar palavra-passe' }))
    expect(screen.getByLabelText('Palavra-passe')).toHaveAttribute('type', 'text')
    fireEvent.click(screen.getByRole('tab', { name: 'Entrar' }))
    expect(screen.getByLabelText('Palavra-passe')).toHaveAttribute('type', 'password')
    expect(screen.getByRole('button', { name: 'Mostrar palavra-passe' })).toBeInTheDocument()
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
