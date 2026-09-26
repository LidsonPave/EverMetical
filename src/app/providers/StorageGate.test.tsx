import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StorageError } from '../../domain/errors'
import { createDefaultSettings } from '../../domain/models/settings'
import { loadSettings } from '../../data/repositories/settingsRepository'
import { StorageGate } from './StorageGate'

vi.mock('../../data/repositories/settingsRepository', () => ({
  loadSettings: vi.fn(),
}))

const loadSettingsMock = vi.mocked(loadSettings)

describe('StorageGate', () => {
  beforeEach(() => {
    loadSettingsMock.mockReset()
  })

  it('mostra a aplicação quando os dados abrem', async () => {
    loadSettingsMock.mockResolvedValue(createDefaultSettings())

    render(<StorageGate>conteúdo da app</StorageGate>)

    expect(await screen.findByText('conteúdo da app')).toBeInTheDocument()
  })

  it('explica o erro e permite tentar novamente', async () => {
    loadSettingsMock
      .mockRejectedValueOnce(new StorageError('falha'))
      .mockResolvedValueOnce(createDefaultSettings())

    render(<StorageGate>conteúdo da app</StorageGate>)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível abrir os teus dados',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByText('conteúdo da app')).toBeInTheDocument()
    expect(loadSettingsMock).toHaveBeenCalledTimes(2)
  })
})
