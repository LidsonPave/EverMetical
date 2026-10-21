import { fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { routes } from '../../app/router'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
}

function navigation() {
  return within(screen.getByRole('navigation', { name: 'Navegação principal' }))
}

describe('BottomNavigation', () => {
  it('mostra as cinco áreas principais', () => {
    renderAt('/')

    const labels = navigation()
      .getAllByRole('link')
      .map((link) => link.textContent)
    expect(labels).toEqual(['Início', 'Histórico', 'Registar', 'Planos', 'Mais'])
  })

  it('marca a área actual com aria-current, não só com cor', () => {
    renderAt('/')

    expect(navigation().getByRole('link', { name: 'Início' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(navigation().getByRole('link', { name: 'Histórico' })).not.toHaveAttribute(
      'aria-current',
    )
  })

  it('navega para outra área ao tocar', async () => {
    renderAt('/')

    fireEvent.click(navigation().getByRole('link', { name: 'Histórico' }))

    expect(await screen.findByRole('heading', { name: 'Histórico' })).toBeInTheDocument()
    expect(navigation().getByRole('link', { name: 'Histórico' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('leva endereços desconhecidos para o Início', async () => {
    renderAt('/nao-existe')

    expect(await screen.findByRole('heading', { name: /Olá!/ })).toBeInTheDocument()
  })
})
