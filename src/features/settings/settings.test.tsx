import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { StorageGate } from '../../app/providers/StorageGate'
import { createDatabase } from '../../data/db/database'
import type { ServiceContext } from '../../domain/services/context'
import { SettingsScreen } from './SettingsScreen'

let counter = 0
async function setup(): Promise<ServiceContext> {
  counter += 1
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-configuracoes-${counter}`),
    now: () => new Date('2026-09-26T10:00:00'),
    createId: () => 'id',
  }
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

    expect(
      await screen.findByRole('button', { name: 'Escuro', pressed: true }),
    ).toBeInTheDocument()
    expect((await context.database.settings.get('app'))?.theme).toBe('dark')
  })
})
