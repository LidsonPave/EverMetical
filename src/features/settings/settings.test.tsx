import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { StorageGate } from '../../app/providers/StorageGate'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { updateAvatar } from '../../domain/services/settingsService'
import { SettingsScreen } from './SettingsScreen'

let counter = 0
const PHOTO = 'data:image/jpeg;base64,/9j/AAAA'

async function setup(photo?: string): Promise<ServiceContext> {
  counter += 1
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-configuracoes-${counter}`),
    now: () => new Date('2026-09-26T10:00:00'),
    createId: () => 'id',
  }
  if (photo) await updateAvatar(photo, context)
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
