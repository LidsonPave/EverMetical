import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { db } from '../data/db/database'
import { createDefaultSettings } from '../domain/models/settings'
import { App } from './App'

describe('App', () => {
  it('na primeira utilização abre o primeiro acesso', async () => {
    render(<App />)

    expect(await screen.findByRole('button', { name: 'Começar' })).toBeInTheDocument()
    expect(screen.getByText('Cada metical com um propósito.')).toBeInTheDocument()
  })

  it('depois do primeiro acesso abre no Início com a navegação principal', async () => {
    await db.settings.put({ ...createDefaultSettings(), onboardingCompleted: true })
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Início' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeInTheDocument()
  })
})
