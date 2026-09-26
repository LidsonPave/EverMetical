// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const srcDir = new URL('..', import.meta.url).pathname

function componentFiles(): string[] {
  return readdirSync(srcDir, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'))
    .map((file) => join(srcDir, file))
}

describe('tipografia (D50)', () => {
  it('não usa texto de 12px nem tamanhos soltos fora da escala', () => {
    const offenders = componentFiles().filter((file) =>
      /\btext-xs\b|\btext-\[\d/.test(readFileSync(file, 'utf8')),
    )
    expect(offenders).toEqual([])
  })

  it('define o token de metadata (13px)', () => {
    const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8')
    expect(css).toContain('--text-caption: 0.8125rem')
  })
})
