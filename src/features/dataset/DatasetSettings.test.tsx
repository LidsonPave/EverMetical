import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StorageGate } from '../../app/providers/StorageGate'
import { createDatabase } from '../../data/db/database'
import { createAccount } from '../../domain/services/accountService'
import type { ServiceContext } from '../../domain/services/context'
import { setPin } from '../../domain/services/securityService'
import { fetchCloudVault } from '../sync/cloudVaultService'
import { MARKER_KEY } from './datasetMarker'
import { accountDatasetName } from './datasetResolver'
import { DatasetSettings } from './DatasetSettings'

const state = vi.hoisted(() => ({ uid: '' }))

function session() {
  return {
    access_token: 'test-token-longer-than-ten',
    refresh_token: 'test-refresh-longer-than-ten',
    expires_at: 4102444800,
    user: { id: state.uid, email: 'demo@example.com' },
  }
}

vi.mock('../auth/supabaseAuth', () => ({
  configuredAuth: () => ({
    url: 'https://example.supabase.co',
    publishableKey: 'sb_publishable_x',
  }),
  readAuthSession: () => session(),
  validateRemoteSession: () => Promise.resolve(session()),
}))

vi.mock('../sync/cloudVaultService', () => ({
  fetchCloudVault: vi.fn(() => Promise.resolve(null)),
}))

let counter = 0
async function setup(options: { pin?: string } = {}): Promise<ServiceContext> {
  counter += 1
  state.uid = `11111111-1111-4111-8111-${String(counter).padStart(12, '0')}`
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-ligar-${counter}`),
    now: () => new Date('2026-12-26T10:00:00'),
    createId: () => `id-${counter}`,
  }
  await createAccount({ name: 'Carteira', type: 'cash', openingBalance: 500000 }, context)
  await context.database.settings.put({
    ...((await context.database.settings.get('app')) ?? {
      id: 'app',
      theme: 'system',
      pinEnabled: false,
      onboardingCompleted: true,
    }),
    onboardingCompleted: true,
  })
  if (options.pin) await setPin(options.pin, context)
  render(
    <StorageGate database={context.database}>
      <DatasetSettings context={context} />
    </StorageGate>,
  )
  await screen.findByText(/Dados só neste telemóvel/)
  return context
}

describe('ligar dados locais à conta, no ecrã', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(fetchCloudVault).mockReset()
    vi.mocked(fetchCloudVault).mockResolvedValue(null)
  })

  it('sem PIN: cópia de segurança, confirmação e activação só no fim', async () => {
    const context = await setup()
    fireEvent.click(await screen.findByRole('button', { name: 'Ligar os meus dados à conta' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Fazer cópia e ligar' }))
    expect(await screen.findByText(/Cópia de segurança pronta e verificada/)).toBeInTheDocument()
    expect(localStorage.getItem(MARKER_KEY)).toBeNull() // ainda nada activado
    fireEvent.click(screen.getByRole('button', { name: 'Já guardei, continuar' }))
    expect(await screen.findByText(/Ligação concluída e verificada/)).toBeInTheDocument()
    expect(localStorage.getItem(MARKER_KEY)).toBe(accountDatasetName(state.uid))
    expect(await context.database.accounts.count()).toBe(1) // origem intacta
  })

  it('cancelar na cópia de segurança não altera nada', async () => {
    await setup()
    fireEvent.click(await screen.findByRole('button', { name: 'Ligar os meus dados à conta' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Fazer cópia e ligar' }))
    await screen.findByText(/Cópia de segurança pronta e verificada/)
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Nada foi alterado/)
    expect(localStorage.getItem(MARKER_KEY)).toBeNull()
  })

  it('conta com dados na nuvem: não liga e explica as opções', async () => {
    vi.mocked(fetchCloudVault).mockResolvedValue({ user_id: 'x', revision: 1, ciphertext: '{}' })
    await setup()
    fireEvent.click(await screen.findByRole('button', { name: 'Ligar os meus dados à conta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/já tem dados/)
    expect(screen.queryByRole('button', { name: 'Fazer cópia e ligar' })).not.toBeInTheDocument()
    expect(localStorage.getItem(MARKER_KEY)).toBeNull()
  })

  it('sem Internet: não avança nem altera nada', async () => {
    vi.mocked(fetchCloudVault).mockRejectedValue(new Error('Sem ligação ao servidor.'))
    await setup()
    fireEvent.click(await screen.findByRole('button', { name: 'Ligar os meus dados à conta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Precisamos de Internet/)
    expect(localStorage.getItem(MARKER_KEY)).toBeNull()
  })

  it('com PIN: PIN errado não altera nada; PIN certo mantém a protecção', async () => {
    await setup({ pin: '2580' })
    fireEvent.click(await screen.findByRole('button', { name: 'Ligar os meus dados à conta' }))
    fireEvent.change(await screen.findByLabelText('PIN actual'), { target: { value: '0000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Fazer cópia e ligar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/PIN errado/)
    expect(localStorage.getItem(MARKER_KEY)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Ligar os meus dados à conta' }))
    fireEvent.change(await screen.findByLabelText('PIN actual'), { target: { value: '2580' } })
    fireEvent.click(screen.getByRole('button', { name: 'Fazer cópia e ligar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Já guardei, continuar' }))
    expect(await screen.findByText(/Ligação concluída e verificada/)).toBeInTheDocument()
    const target = createDatabase(accountDatasetName(state.uid))
    expect((await target.settings.get('app'))?.pinEnabled).toBe(true)
    target.close()
  })

  it('PIN novo: exige dois PIN iguais antes de mexer em dados', async () => {
    await setup({ pin: '2580' })
    fireEvent.click(await screen.findByRole('button', { name: 'Ligar os meus dados à conta' }))
    fireEvent.click(await screen.findByLabelText('Definir outro PIN'))
    fireEvent.change(screen.getByLabelText('PIN novo'), { target: { value: '135790' } })
    fireEvent.change(screen.getByLabelText('Repetir PIN novo'), { target: { value: '135791' } })
    fireEvent.click(screen.getByRole('button', { name: 'Fazer cópia e ligar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/não são iguais/)
    expect(localStorage.getItem(MARKER_KEY)).toBeNull()
  })
})
