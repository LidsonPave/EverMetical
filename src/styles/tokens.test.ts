// @vitest-environment node
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Lido do disco: o Vitest substitui ficheiros CSS importados por texto vazio.
const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8')

const darkStart = css.indexOf(":root[data-theme='dark'] {")
const darkBlock = css.slice(darkStart, css.indexOf('}', darkStart))

/** Valor do token; no tema escuro, o que não muda vem do tema claro. */
function readToken(name: string, theme: 'light' | 'dark' = 'light'): string {
  const pattern = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`)
  const match = (theme === 'dark' ? pattern.exec(darkBlock) : null) ?? pattern.exec(css)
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
    ['em-on-accent', 'em-deep-green'],
    ['em-on-accent', 'em-danger'],
    ['em-on-petrol', 'em-petrol'],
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

describe('tema escuro (D25) — mesmo contraste', () => {
  it('o bloco do tema escuro existe', () => {
    expect(darkStart).toBeGreaterThan(0)
  })

  it.each([
    ['em-text', 'em-background', 4.5],
    ['em-text', 'em-surface', 4.5],
    ['em-text-secondary', 'em-background', 4.5],
    ['em-text-secondary', 'em-surface', 4.5],
    ['em-deep-green', 'em-background', 4.5],
    ['em-deep-green', 'em-surface', 4.5],
    ['em-on-accent', 'em-deep-green', 4.5],
    ['em-on-accent', 'em-danger', 4.5],
    ['em-success', 'em-surface', 4.5],
    ['em-warning', 'em-surface', 4.5],
    ['em-danger', 'em-surface', 4.5],
    ['em-info', 'em-surface', 4.5],
    ['em-ever-teal', 'em-surface', 4.5],
    ['em-on-petrol', 'em-petrol', 4.5],
    ['em-petrol', 'em-lime', 4.5],
    ['em-ever-green', 'em-surface', 3],
    ['em-lime', 'em-petrol', 3],
  ])('%s sobre %s', (foreground, background, minimum) => {
    expect(
      contrastRatio(readToken(foreground, 'dark'), readToken(background, 'dark')),
    ).toBeGreaterThanOrEqual(minimum)
  })
})
