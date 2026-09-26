// @vitest-environment node
/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const root = new URL('../../', import.meta.url)
const indexHtml = readFileSync(new URL('index.html', root), 'utf8')

function pngSize(path: string): { width: number; height: number } {
  const buffer = readFileSync(new URL(`public/${path}`, root))
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

describe('ícones da marca (D36 / D45)', () => {
  it('todos os ícones referidos em index.html existem em public/', () => {
    const hrefs = [
      ...indexHtml.matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]*href="\/([^"]+)"/g),
    ].map((match) => match[1] ?? '')
    expect(hrefs.length).toBeGreaterThan(0)
    for (const href of hrefs) {
      expect(existsSync(new URL(`public/${href}`, root)), href).toBe(true)
    }
  })

  it.each([
    ['icons/icon-192.png', 192],
    ['icons/icon-512.png', 512],
    ['icons/icon-maskable-192.png', 192],
    ['icons/icon-maskable-512.png', 512],
    ['apple-touch-icon.png', 180],
    ['favicon-32.png', 32],
  ])('%s tem %ipx', (path, size) => {
    expect(pngSize(path)).toEqual({ width: size, height: size })
  })
})
