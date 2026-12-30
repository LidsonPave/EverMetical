import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { readAuthSession } from '../features/auth/supabaseAuth'
import { fetchCloudVault } from '../features/sync/cloudVaultService'
import { createDatabase, db } from '../data/db/database'
import { createDefaultSettings } from '../domain/models/settings'
import { MARKER_KEY } from '../features/dataset/datasetMarker'
import { listDatabaseNames } from '../features/dataset/datasetProbe'
import {
  accountDatasetName,
  isDatasetName,
  LOCAL_DATASET,
} from '../features/dataset/datasetResolver'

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

/** Esvazia todos os datasets e o marcador, sem apagar bases que a app mantém abertas. */
async function resetStorage() {
  localStorage.clear()
  for (const name of (await listDatabaseNames()) ?? []) {
    if (!isDatasetName(name)) continue
    const database = name === LOCAL_DATASET ? db : createDatabase(name)
    await Promise.all(database.tables.map((table) => table.clear()))
    if (database !== db) database.close()
  }
}

async function seedFinishedSetup(name: string) {
  const database = name === LOCAL_DATASET ? db : createDatabase(name)
  await database.settings.put({ ...createDefaultSettings(), onboardingCompleted: true })
  if (database !== db) database.close()
}

async function reachAccountStep() {
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Começar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Saltar' }))
  await screen.findByRole('button', { name: 'Continuar sem conta' })
}

describe('entrada: a conta é opcional', () => {
  beforeEach(async () => {
    vi.mocked(readAuthSession).mockReturnValue(null)
    vi.mocked(fetchCloudVault).mockReset()
    await resetStorage()
  })

  it('num telemóvel sem dados mostra a apresentação antes de pedir qualquer registo', async () => {
    render(<App />)
    expect(await screen.findByText(/mais organizado/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Começar' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Já tenho uma conta — Iniciar sessão' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Criar conta' })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('navigation', { name: 'Navegação principal' }),
    ).not.toBeInTheDocument()
  })

  it('depois da apresentação e dos três benefícios, a conta é opcional', async () => {
    await reachAccountStep()
    expect(screen.getByRole('button', { name: 'Continuar sem conta' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Criar conta' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Já tenho conta' })).toBeInTheDocument()
  })

  it('os três benefícios percorrem-se com «Seguinte» e «Anterior»', async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Começar' }))
    expect(screen.getByRole('heading', { name: 'Organiza o teu dinheiro' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Seguinte' }))
    expect(screen.getByRole('heading', { name: 'Planeia melhor' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Anterior' }))
    expect(screen.getByRole('heading', { name: 'Organiza o teu dinheiro' })).toBeInTheDocument()
  })

  it('«Continuar sem conta» começa a configuração local sem consultar a nuvem', async () => {
    await reachAccountStep()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar sem conta' }))
    expect(
      await screen.findByRole('heading', { name: 'Vamos começar pelo básico.' }),
    ).toBeInTheDocument()
    expect(fetchCloudVault).not.toHaveBeenCalled()
    expect(localStorage.getItem(MARKER_KEY)).toBe(LOCAL_DATASET)
  })

  it('com dados locais já criados, abre-os sem conta, sem Internet e sem configuração nova', async () => {
    await seedFinishedSetup(LOCAL_DATASET)
    render(<App />)
    expect(
      await screen.findByRole('navigation', { name: 'Navegação principal' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Vamos começar pelo básico.' }),
    ).not.toBeInTheDocument()
    expect(fetchCloudVault).not.toHaveBeenCalled()
  })

  it('depois de terminar a sessão, os dados da conta continuam a abrir neste telemóvel', async () => {
    const name = accountDatasetName(signedInSession.user.id)
    await seedFinishedSetup(name)
    localStorage.setItem(MARKER_KEY, name)
    render(<App />)
    expect(
      await screen.findByRole('navigation', { name: 'Navegação principal' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('com sessão de outra conta, abre os dados activos mas não sincroniza nem mistura', async () => {
    await seedFinishedSetup(LOCAL_DATASET)
    localStorage.setItem(MARKER_KEY, LOCAL_DATASET)
    vi.mocked(readAuthSession).mockReturnValue(signedInSession)
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/não vamos sincronizar/)
    expect(
      await screen.findByRole('navigation', { name: 'Navegação principal' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abrir os dados desta conta' })).toBeInTheDocument()
  })

  async function signIn() {
    await reachAccountStep()
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    vi.mocked(readAuthSession).mockReturnValue(signedInSession)
    fireEvent.click(await screen.findByRole('button', { name: 'Criar conta' }))
  }

  it('depois de criar conta, sem cofre na nuvem, mostra o primeiro acesso', async () => {
    vi.mocked(fetchCloudVault).mockResolvedValue(null)
    await signIn()
    expect(
      await screen.findByRole('heading', { name: 'Vamos começar pelo básico.' }),
    ).toBeInTheDocument()
  })

  it('com cofre na nuvem, oferece recuperar os dados antes de criar um orçamento novo', async () => {
    vi.mocked(fetchCloudVault).mockResolvedValue({
      user_id: signedInSession.user.id,
      revision: 3,
      ciphertext: '{}',
    })
    await signIn()
    expect(await screen.findByRole('heading', { name: 'Bem-vindo de volta!' })).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Vamos começar pelo básico.' }),
    ).not.toBeInTheDocument()
  })

  it('sem o código de recuperação explica as opções e só recomeça com confirmação', async () => {
    vi.mocked(fetchCloudVault).mockResolvedValue({
      user_id: signedInSession.user.id,
      revision: 3,
      ciphertext: '{}',
    })
    await signIn()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Não tenho o código de recuperação' }),
    )
    expect(screen.getByText(/Nem o EverMetical consegue repô-lo/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Começar de novo neste telemóvel' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/fica\s+intacta/)
    expect(
      screen.queryByRole('heading', { name: 'Vamos começar pelo básico.' }),
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sim, começar de novo' }))
    expect(
      await screen.findByRole('heading', { name: 'Vamos começar pelo básico.' }),
    ).toBeInTheDocument()
  })

  it('se não der para verificar a nuvem, não começa uma configuração nova', async () => {
    vi.mocked(fetchCloudVault).mockRejectedValue(new Error('sem rede'))
    await signIn()
    expect(
      await screen.findByRole('heading', { name: 'Não conseguimos verificar os teus dados' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Vamos começar pelo básico.' }),
    ).not.toBeInTheDocument()
  })
})
