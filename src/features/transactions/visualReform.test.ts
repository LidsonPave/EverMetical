// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('../../styles/index.css', import.meta.url), 'utf8')
const history = readFileSync(new URL('./TransactionsScreen.tsx', import.meta.url), 'utf8')
const sms = readFileSync(new URL('../sms/PasteSmsScreen.tsx', import.meta.url), 'utf8')

describe('reformulação visual Histórico e SMS (2.8.2)', () => {
  it('usa saída coral e entrada verde, sem depender de classes removidas do Tailwind', () => {
    expect(css).toContain("[data-direction='out']")
    expect(css).toContain("[data-direction='in']")
    expect(css).toContain('#ff7280')
    expect(css).toContain('#39e6a1')
    expect(history).toContain('className="ever-history-screen"')
    expect(history).toContain('title="Histórico"')
  })

  it('mantém revisão editável e a gravação dependente de confirmação', () => {
    expect(sms).toContain('aria-label="Rever movimento"')
    expect(sms).toContain('disabled={missing.length > 0 || saving}')
    expect(sms).toContain('confirmSmsImport(')
    expect(sms).toContain('reviewStep(')
  })

  it('apresenta a origem dos dados sem tamanhos de letra proibidos', () => {
    expect(sms).toContain('do SMS')
    expect(sms).not.toMatch(/\btext-xs\b|\btext-\[\d/)
  })
})
