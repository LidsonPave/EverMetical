// @vitest-environment node
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Lido do disco: o Vitest substitui ficheiros CSS importados por texto vazio.
const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8')

function readToken(name: string): string {
  const match = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css)
  if (!match?.[1]) {
    throw new Error(`Token --${name} não encontrado em index.css`)
  }
  return match[1]
}

function relativeLuminance(hex: string): number {
  const channel = (start: number): number => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

function contrastRatio(foreground: string, background: string): number {
  const [light, dark] = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (a, b) => b - a,
  ) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

describe('tokens de cor — texto (WCAG AA, 4,5:1)', () => {
  it.each([
    ['em-text', 'em-background'],
    ['em-text', 'em-surface'],
    ['em-text-secondary', 'em-background'],
    ['em-text-secondary', 'em-surface'],
    ['em-deep-green', 'em-background'],
    ['em-deep-green', 'em-surface'],
    ['em-surface', 'em-deep-green'],
    ['em-success', 'em-background'],
    ['em-success', 'em-surface'],
    ['em-warning', 'em-background'],
    ['em-warning', 'em-surface'],
    ['em-danger', 'em-background'],
    ['em-danger', 'em-surface'],
    ['em-surface', 'em-danger'],
    ['em-info', 'em-background'],
    ['em-info', 'em-surface'],
    ['em-ever-teal', 'em-surface'],
    ['em-surface', 'em-ever-teal'],
    ['em-surface', 'em-petrol'],
    ['em-petrol', 'em-lime'],
  ])('%s sobre %s', (foreground, background) => {
    expect(contrastRatio(readToken(foreground), readToken(background))).toBeGreaterThanOrEqual(4.5)
  })
})

describe('tokens de cor — elementos gráficos e texto grande (3:1)', () => {
  it.each([
    ['em-ever-green', 'em-surface'],
    ['em-lime', 'em-petrol'],
    ['em-emerald', 'em-petrol'],
  ])('%s sobre %s', (foreground, background) => {
    expect(contrastRatio(readToken(foreground), readToken(background))).toBeGreaterThanOrEqual(3)
  })
})
