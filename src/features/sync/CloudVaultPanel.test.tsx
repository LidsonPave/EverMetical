import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { CloudVaultPanel } from './CloudVaultPanel'

vi.mock('../../app/providers/SettingsContext', () => ({
  useSettings: () => ({ reload: () => undefined }),
}))
vi.mock('../auth/supabaseAuth', () => ({
  configuredAuth: () => null,
  readAuthSession: () => null,
  validateRemoteSession: vi.fn(),
}))

describe('Dados online simples (v2.5.5)', () => {
  it('apresenta um único caminho principal e explica que não é preciso cópia manual', () => {
    render(
      <MemoryRouter>
        <CloudVaultPanel />
      </MemoryRouter>,
    )
    expect(screen.getByText('Guardar os meus dados')).toBeInTheDocument()
    expect(screen.getByLabelText('Cria um código de recuperação')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Activar protecção automática' })).toBeDisabled()
    expect(
      screen.queryByRole('button', { name: 'Comparar sem substituir' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText(/guardar automaticamente as tuas alterações online/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Guardar uma cópia online agora' }).closest('details'),
    ).not.toHaveAttribute('open')
    fireEvent.change(screen.getByLabelText('Cria um código de recuperação'), {
      target: { value: 'uma-frase-longa-de-teste' },
    })
    expect(screen.getByRole('button', { name: 'Activar protecção automática' })).toBeEnabled()
  })

  it('mostra recuperação apenas quando o utilizador a pede e mantém opções avançadas recolhidas', () => {
    render(
      <MemoryRouter>
        <CloudVaultPanel />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Já tenho dados noutro telemóvel' }))
    expect(screen.getByLabelText('O teu código de recuperação')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Procurar os meus dados' })).toBeDisabled()
    expect(
      screen.queryByRole('button', { name: 'Activar protecção automática' }),
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar à protecção automática' }))
    expect(screen.getByRole('button', { name: 'Activar protecção automática' })).toBeInTheDocument()
    fireEvent.click(screen.getByText('Outras opções'))
    expect(screen.getByRole('button', { name: 'Guardar uma cópia online agora' })).toBeDisabled()
  })

  it('no primeiro acesso com cópia online só permite recuperar: nada de enviar nem de voltar à protecção', () => {
    render(
      <MemoryRouter>
        <CloudVaultPanel restoreOnly />
      </MemoryRouter>,
    )
    expect(screen.getByLabelText('O teu código de recuperação')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Procurar os meus dados' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Voltar à protecção automática' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Outras opções')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Guardar uma cópia online agora' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Activar protecção automática' }),
    ).not.toBeInTheDocument()
  })
})
