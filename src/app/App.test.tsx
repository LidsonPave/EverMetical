import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'

describe('App', () => {
  it('mostra o nome e o slogan oficial', () => {
    render(<App />)

    expect(screen.getByRole('heading', { name: 'EverMetical' })).toBeInTheDocument()
    expect(screen.getByText('Cada metical com um propósito.')).toBeInTheDocument()
  })
})
