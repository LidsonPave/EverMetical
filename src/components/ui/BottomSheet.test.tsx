import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BottomSheet } from './BottomSheet'

describe('BottomSheet', () => {
  it('é uma janela modal com título, corpo e rodapé fixo', () => {
    render(
      <BottomSheet title="Quadrado 3" onClose={() => undefined} footer={<button>Confirmar</button>}>
        <p>Conteúdo</p>
      </BottomSheet>,
    )

    const dialog = screen.getByRole('dialog', { name: 'Quadrado 3' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByText('Conteúdo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeInTheDocument()
  })

  it('fecha com o X, com Esc e ao tocar fora', () => {
    const onClose = vi.fn()
    const { container } = render(
      <BottomSheet title="Janela" onClose={onClose}>
        <p>Conteúdo</p>
      </BottomSheet>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    fireEvent.click(container.querySelector('[aria-hidden="true"]') as HTMLElement)

    expect(onClose).toHaveBeenCalledTimes(3)
  })

  it('tocar dentro da janela não a fecha', () => {
    const onClose = vi.fn()
    render(
      <BottomSheet title="Janela" onClose={onClose}>
        <p>Conteúdo</p>
      </BottomSheet>,
    )

    fireEvent.click(screen.getByText('Conteúdo'))

    expect(onClose).not.toHaveBeenCalled()
  })

  it('bloqueia o scroll da página e devolve o foco ao fechar', () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()

    const { unmount } = render(
      <BottomSheet title="Janela" onClose={() => undefined}>
        <p>Conteúdo</p>
      </BottomSheet>,
    )
    expect(document.body.style.overflow).toBe('hidden')
    expect(screen.getByRole('dialog')).toHaveFocus()

    unmount()
    expect(document.body.style.overflow).toBe('')
    expect(opener).toHaveFocus()
    opener.remove()
  })

  it('o Tab fica preso dentro da janela', () => {
    render(
      <BottomSheet title="Janela" onClose={() => undefined} footer={<button>Último</button>}>
        <button>Primeiro</button>
      </BottomSheet>,
    )
    const last = screen.getByRole('button', { name: 'Último' })
    last.focus()

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Tab' })

    expect(screen.getByRole('button', { name: 'Fechar' })).toHaveFocus()
  })
})
