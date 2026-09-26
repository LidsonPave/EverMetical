import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { UpdatePrompt } from './UpdatePrompt'

describe('UpdatePrompt', () => {
  it('não mostra nada quando não há novidades', () => {
    const { container } = render(
      <UpdatePrompt
        needRefresh={false}
        offlineReady={false}
        onUpdate={vi.fn()}
        onDismiss={vi.fn()}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('avisa da nova versão e só actualiza quando o utilizador aceita', () => {
    const onUpdate = vi.fn()
    const onDismiss = vi.fn()
    render(
      <UpdatePrompt needRefresh offlineReady={false} onUpdate={onUpdate} onDismiss={onDismiss} />,
    )

    expect(screen.getByText('Há uma nova versão do EverMetical.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }))
    expect(onUpdate).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Agora não' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('confirma que a aplicação funciona sem Internet', () => {
    const onDismiss = vi.fn()
    render(
      <UpdatePrompt needRefresh={false} offlineReady onUpdate={vi.fn()} onDismiss={onDismiss} />,
    )

    expect(screen.getByText('O EverMetical já funciona sem Internet.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Actualizar' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})
