// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseBackup } from '../../domain/backup/backupFormat'

function example(): Record<string, unknown> {
  return JSON.parse(
    readFileSync(new URL('../../../qa/EverMetical_DADOS_FICTICIOS.json', import.meta.url), 'utf8'),
  ) as Record<string, unknown>
}

describe('histórico de metas em cópias e sincronização', () => {
  it('conserva a conclusão numa cópia restaurada', () => {
    const raw = example()
    const data = raw.data as Record<string, unknown>
    const categories = data.categories as Array<Record<string, unknown>>
    const phone = categories.find((cat) => cat.id === 'qa-phone')!
    phone.goalRealizedAt = '2026-10-20T10:00:00.000Z'
    const result = parseBackup(raw, 7)
    expect(result.data.categories.find((cat) => cat.id === 'qa-phone')?.goalRealizedAt).toBe(
      phone.goalRealizedAt,
    )
  })
  it('rejeita estado de realização incoerente ou com data inválida', () => {
    const raw = example()
    const data = raw.data as Record<string, unknown>
    const categories = data.categories as Array<Record<string, unknown>>
    const phone = categories.find((cat) => cat.id === 'qa-phone')!
    phone.goalRealizedAt = 'invalid'
    expect(() => parseBackup(raw, 7)).toThrow()
    phone.goalRealizedAt = '2026-10-20T10:00:00.000Z'
    phone.targetType = 'monthly'
    expect(() => parseBackup(raw, 7)).toThrow()
  })
})
