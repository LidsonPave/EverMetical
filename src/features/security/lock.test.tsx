import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StorageGate } from '../../app/providers/StorageGate'
import { createDatabase } from '../../data/db/database'
import { loadSettings } from '../../data/repositories/settingsRepository'
import type { ServiceContext } from '../../domain/services/context'
import { setPin } from '../../domain/services/securityService'
import { AppLock } from './AppLock'

let counter = 0
async function setup(): Promise<ServiceContext> {
  counter += 1
  const context: ServiceContext = {
    database: createDatabase(`evermetical-ui-bloqueio-${counter}`),
    now: () => new Date('2026-09-26T10:00:00'),
    createId: () => 'id',
  }
  await setPin('1234', context)
  render(
    <StorageGate database={context.database}>
      <AppLock context={context}>
        <p>Conteúdo da app</p>
      </AppLock>
    </StorageGate>,
  )
  await screen.findByRole('dialog', { name: 'EverMetical bloqueado' })
  return context
}

function typePin(pin: string) {
  for (const digit of pin) fireEvent.click(screen.getByRole('button', { name: digit }))
}

describe('bloqueio da app (D55)', () => {
  it('abre com o PIN certo; o errado avisa', async () => {
    await setup()
    expect(screen.getByText('Escreve o teu PIN')).toBeInTheDocument()
    expect(screen.getByText('Conteúdo da app').closest('[inert]')).not.toBeNull()

    typePin('1235')
    expect(await screen.findByText('PIN errado. Tenta outra vez.')).toBeInTheDocument()

    typePin('1234')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByText('Conteúdo da app').closest('[inert]')).toBeNull()
  })

  it('esqueci o PIN (sem impressão digital): só apagando os dados', async () => {
    const context = await setup()
    fireEvent.click(screen.getByRole('button', { name: 'Esqueci o PIN' }))
    expect(screen.getByText(/Não há servidor para recuperar o PIN/)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Escreve APAGAR para confirmar'), {
      target: { value: 'apagar' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Apagar tudo' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await loadSettings(context.database)).pinEnabled).toBe(false)
  })
})
