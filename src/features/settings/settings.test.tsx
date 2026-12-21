import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { StorageGate } from '../../app/providers/StorageGate'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { createAccount } from '../../domain/services/accountService'
import { exportBackup } from '../../domain/services/backupService'
import { dismissEviMessage } from '../../domain/services/eviService'
import { updateAvatar } from '../../domain/services/settingsService'
import { SettingsScreen } from './SettingsScreen'

let counter = 0
const PHOTO = 'data:image/jpeg;base64,/9j/AAAA'

async function setup(
  photo?: string,
  seed?: (context: ServiceContext) => Promise<unknown>,
): Promise<ServiceContext> {
  counter += 1
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-configuracoes-${counter}`),
    now: () => new Date('2026-09-26T10:00:00'),
    createId: () => 'id',
  }
  if (photo) await updateAvatar(photo, context)
  if (seed) await seed(context)
  render(
    <StorageGate database={context.database}>
      <MemoryRouter>
        <SettingsScreen context={context} />
      </MemoryRouter>
    </StorageGate>,
  )
  await screen.findByRole('heading', { name: 'Configurações' })
  return context
}

describe('Configurações (D54)', () => {
  it('editar o nome e apagá-lo', async () => {
    const context = await setup()
    expect(screen.getByText('Sem nome')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Editar nome' }))
    fireEvent.change(screen.getByLabelText('O teu nome'), { target: { value: '  Lidson ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Lidson')).toBeInTheDocument()
    expect((await context.database.settings.get('app'))?.displayName).toBe('Lidson')

    fireEvent.click(screen.getByRole('button', { name: 'Editar nome' }))
    fireEvent.change(screen.getByLabelText('O teu nome'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Sem nome')).toBeInTheDocument()
    expect((await context.database.settings.get('app'))?.displayName).toBeUndefined()
  })

  it('escolher o tema: Automático por defeito, depois Escuro', async () => {
    const context = await setup()
    expect(screen.getByRole('button', { name: 'Automático' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Escuro' }))

    expect(await screen.findByRole('button', { name: 'Escuro', pressed: true })).toBeInTheDocument()
    expect((await context.database.settings.get('app'))?.theme).toBe('dark')
  })

  it('foto do perfil: mostrar e remover', async () => {
    const context = await setup(PHOTO)
    expect(screen.getByRole('img', { name: 'A tua foto' })).toHaveAttribute('src', PHOTO)

    fireEvent.click(screen.getByRole('button', { name: 'Remover foto' }))

    expect(await screen.findByText('Escolher foto')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'A tua foto' })).not.toBeInTheDocument()
    expect((await context.database.settings.get('app'))?.avatar).toBeUndefined()
  })

  it('só aceita imagens', async () => {
    await setup()
    const file = new File(['olá'], 'notas.txt', { type: 'text/plain' })

    fireEvent.change(screen.getByLabelText('Escolher foto'), { target: { files: [file] } })

    expect(await screen.findByRole('alert')).toHaveTextContent('Escolhe uma imagem')
  })

  it('a foto guardada tem de ser uma imagem pequena', async () => {
    const context = await setup()
    await expect(updateAvatar('https://exemplo.com/foto.jpg', context)).rejects.toThrow(
      'Não foi possível usar esta imagem',
    )
  })
})

describe('Organização e apresentação (2.9.1)', () => {
  it('mantém as áreas essenciais acessíveis e a Evi identificada', async () => {
    await setup()
    for (const title of [
      'Perfil',
      'A minha conta',
      'Segurança',
      'Os teus dados',
      'Aparência',
      'Evi, a tua assistente',
      'Ajuda',
    ]) {
      expect(screen.getByRole('region', { name: title })).toBeInTheDocument()
    }
    expect(
      screen.getByText('Gere a tua conta, a privacidade e as preferências.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Dicas ao teu ritmo, sempre sob controlo.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Editar nome' })).toBeInTheDocument()
  })
})

describe('Segurança nas Configurações (D55)', () => {
  it('criar PIN, escolher quando bloquear e desligar com o PIN actual', async () => {
    const context = await setup()
    const section = screen.getByRole('region', { name: 'Segurança' })
    fireEvent.click(within(section).getByRole('button', { name: 'Criar PIN' }))
    fireEvent.change(screen.getByLabelText('Novo PIN (4 a 6 números)'), {
      target: { value: '2580' },
    })
    fireEvent.change(screen.getByLabelText('Repete o novo PIN'), { target: { value: '2581' } })
    fireEvent.click(within(section).getByRole('button', { name: 'Criar PIN' }))
    expect(await screen.findByText('Os dois PINs novos não são iguais.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Repete o novo PIN'), { target: { value: '2580' } })
    fireEvent.click(within(section).getByRole('button', { name: 'Criar PIN' }))
    expect(await screen.findByText(/Ligado ✓/)).toBeInTheDocument()
    expect((await context.database.settings.get('app'))?.pinEnabled).toBe(true)

    expect(screen.getByRole('button', { name: 'Após 1 minuto', pressed: true })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Imediatamente' }))
    expect(
      await screen.findByRole('button', { name: 'Imediatamente', pressed: true }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Desligar' }))
    fireEvent.change(screen.getByLabelText('PIN actual'), { target: { value: '1111' } })
    fireEvent.click(within(section).getByRole('button', { name: 'Desligar' }))
    expect(await screen.findByText('O PIN actual está errado.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('PIN actual'), { target: { value: '2580' } })
    fireEvent.click(within(section).getByRole('button', { name: 'Desligar' }))
    expect(await within(section).findByRole('button', { name: 'Criar PIN' })).toBeInTheDocument()
    expect((await context.database.settings.get('app'))?.pinEnabled).toBe(false)
  })
})

describe('Os teus dados (D54, D56)', () => {
  it('fazer uma cópia de segurança', async () => {
    const context = await setup()
    fireEvent.click(screen.getByText('Cópias em ficheiro e limpeza'))
    expect(screen.getByText(/Ainda não fizeste nenhuma cópia/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Fazer cópia' }))
    fireEvent.click(screen.getByRole('button', { name: 'Criar cópia' }))

    expect(await screen.findByText('Cópia pronta.')).toBeInTheDocument()
    expect(await screen.findByText('Última cópia: Hoje.')).toBeInTheDocument()
    expect((await context.database.settings.get('app'))?.lastBackupAt).toBeDefined()
  })

  it('restaurar uma cópia substitui os dados', async () => {
    const source: ServiceContext = {
      database: createDatabase(`evermetical-ui-copia-origem-${counter}`),
      now: () => new Date('2026-09-26T10:00:00'),
      createId: () => 'conta-1',
    }
    await createAccount({ name: 'M-Pesa', type: 'mpesa', openingBalance: 100000 }, source)
    const { text } = await exportBackup({}, source)

    const context = await setup()
    fireEvent.click(screen.getByText('Cópias em ficheiro e limpeza'))
    const file = new File([text], 'copia.json', { type: 'application/json' })
    fireEvent.change(screen.getByLabelText('Restaurar'), { target: { files: [file] } })

    expect(await screen.findByText(/1 conta, 1 movimento/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar' }))

    await screen.findByText(/Última cópia/)
    expect(await context.database.accounts.count()).toBe(1)
  })

  it('apagar todos os dados só depois de escrever APAGAR', async () => {
    const context = await setup()
    fireEvent.click(screen.getByText('Cópias em ficheiro e limpeza'))
    await createAccount({ name: 'Carteira', type: 'cash', openingBalance: 5000 }, context)

    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    const erase = screen.getByRole('button', { name: 'Apagar tudo' })
    expect(erase).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Escreve APAGAR para confirmar'), {
      target: { value: 'APAGAR' },
    })
    fireEvent.click(erase)

    expect(await screen.findByRole('button', { name: 'Apagar' })).toBeInTheDocument()
    expect(await context.database.accounts.count()).toBe(0)
  })
})

describe('Ajuda (D54)', () => {
  it('enviar opinião abre o e-mail já preenchido', async () => {
    await setup()
    fireEvent.click(screen.getByRole('button', { name: /^Enviar opinião/ }))
    expect(screen.getByRole('button', { name: 'Enviar por e-mail' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: '4 de 5' }))
    fireEvent.change(screen.getByLabelText('O que achaste da app?'), {
      target: { value: 'Muito útil' },
    })

    const link = screen.getByRole('link', { name: 'Enviar por e-mail' })
    const href = link.getAttribute('href') ?? ''
    expect(href.startsWith('mailto:everymetical.suporte@gmail.com?subject=')).toBe(true)
    expect(decodeURIComponent(href)).toContain('Muito útil')
    expect(decodeURIComponent(href)).toContain('(4 de 5)')
  })

  it('sobre a app mostra a versão', async () => {
    await setup()
    fireEvent.click(screen.getByRole('button', { name: /^Sobre a app/ }))
    expect(
      screen.getByText(/Os teus dados financeiros são guardados neste dispositivo/),
    ).toBeInTheDocument()
  })
})

describe('Evi nas Configurações (DE9)', () => {
  it('desligar as dicas e mostrar outra vez as que foram fechadas', async () => {
    const context = await setup()
    await dismissEviMessage({ id: 'tip.reports', repeat: 'once' }, context)
    const section = screen.getByRole('region', { name: 'Evi, a tua assistente' })
    const toggle = within(section).getByRole('switch', { name: 'Dicas da Evi' })
    expect(toggle).toHaveAttribute('aria-checked', 'true')

    fireEvent.click(toggle)
    expect(
      await within(section).findByRole('switch', { name: 'Dicas da Evi', checked: false }),
    ).toBeInTheDocument()
    expect((await context.database.settings.get('app'))?.evi?.tips).toBe(false)

    fireEvent.click(within(section).getByRole('button', { name: 'Mostrar outra vez as dicas' }))
    expect(await within(section).findByText(/as dicas que fechaste voltam/)).toBeInTheDocument()
    expect((await context.database.settings.get('app'))?.evi?.seen).toEqual({})
  })
})

describe('Sugestões personalizadas (D61)', () => {
  const stamp = '2026-09-26T10:00:00.000Z'
  async function seed({ database }: ServiceContext) {
    await database.categories.add({
      id: 'cat-medico',
      groupId: 'g',
      name: 'Necessidades médicas',
      type: 'expense',
      icon: '',
      status: 'active',
      isSystem: false,
      sortOrder: 0,
      createdAt: stamp,
      updatedAt: stamp,
    })
    await database.smsRules.bulkAdd([
      {
        id: 'r1',
        kind: 'category',
        keyType: 'counterparty',
        key: 'farmacia x',
        label: 'FARMACIA X',
        value: 'cat-medico',
        streak: 2,
        updatedAt: stamp,
      },
      {
        id: 'r2',
        kind: 'category',
        keyType: 'counterparty',
        key: 'loja y',
        label: 'LOJA Y',
        value: 'cat-medico',
        streak: 1,
        updatedAt: stamp,
      },
    ])
  }

  it('mostra o que foi aprendido, desliga sem apagar e apaga só depois de confirmar', async () => {
    const context = await setup(undefined, seed)
    const section = screen.getByRole('region', { name: 'Evi, a tua assistente' })
    const toggle = within(section).getByRole('switch', { name: 'Sugestões personalizadas' })
    expect(toggle).toHaveAttribute('aria-checked', 'true')
    expect(within(section).getByText(/pode guardar algumas das tuas escolhas/)).toBeInTheDocument()

    // Só as preferências estabelecidas aparecem; uma observação solta não.
    const list = await within(section).findByRole('list', { name: 'Preferências aprendidas' })
    expect(within(list).getByText('FARMACIA X')).toBeInTheDocument()
    expect(within(list).getByText('Necessidades médicas')).toBeInTheDocument()
    expect(within(list).queryByText('LOJA Y')).toBeNull()

    // Desligar não apaga.
    fireEvent.click(toggle)
    expect(
      await within(section).findByRole('switch', {
        name: 'Sugestões personalizadas',
        checked: false,
      }),
    ).toBeInTheDocument()
    expect((await context.database.settings.get('app'))?.smsLearning).toBe(false)
    expect(await context.database.smsRules.count()).toBe(2)

    // Apagar pede confirmação; Cancelar não apaga.
    fireEvent.click(within(section).getByRole('button', { name: 'Apagar preferências aprendidas' }))
    const dialog = within(section).getByRole('alertdialog', { name: 'Apagar preferências' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(await context.database.smsRules.count()).toBe(2)

    fireEvent.click(within(section).getByRole('button', { name: 'Apagar preferências aprendidas' }))
    fireEvent.click(
      within(within(section).getByRole('alertdialog')).getByRole('button', { name: 'Sim, apagar' }),
    )
    expect(
      await within(section).findByText('Ainda não há preferências aprendidas.'),
    ).toBeInTheDocument()
    expect(await context.database.smsRules.count()).toBe(0)
  })
})
