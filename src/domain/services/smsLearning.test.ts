// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDatabase } from '../../data/db/database'
import { loadSettings } from '../../data/repositories/settingsRepository'
import { createAccount } from './accountService'
import { exportBackup, openBackup, restoreBackup } from './backupService'
import type { ServiceContext } from './context'
import { completeOnboarding } from './onboardingService'
import { confirmSmsImport, prepareSms } from './smsImportService'
import { deleteSmsRules, loadSmsPreferences, setSmsLearning } from './smsLearningService'

/**
 * Fase 5 — aprendizagem local (D61). Textos [sintético]: parser genérico, sem templates de
 * operadores. Cada SMS tem uma referência diferente para não ser tomado como duplicado.
 */
const farmacia = (ref: string) => `M-Pesa: Pagaste 500,00MT a FARMACIA X em 27/09/2026. Ref ${ref}.`

let counter = 0
async function setup() {
  counter += 1
  let id = 0
  const context: ServiceContext = {
    database: createDatabase(`evermetical-aprender-${counter}`),
    now: () => new Date('2026-09-28T10:00:00'),
    createId: () => {
      id += 1
      return `id-${counter}-${id}`
    },
  }
  await completeOnboarding(
    {
      accounts: [{ name: 'Carteira', type: 'cash', openingBalance: 100000 }],
      categories: [
        { groupName: 'Necessidades', name: 'Saúde' },
        { groupName: 'Necessidades', name: 'Necessidades médicas' },
      ],
      assignments: [],
    },
    context,
  )
  const mpesa = await createAccount(
    { name: 'M-Pesa', type: 'mpesa', openingBalance: 300000 },
    context,
  )
  const categories = await context.database.categories.toArray()
  const idOf = (name: string) => categories.find((category) => category.name === name)?.id ?? ''
  return { context, mpesa, idOf }
}

type Setup = Awaited<ReturnType<typeof setup>>

/** Cola, revê e confirma — com a categoria que a pessoa escolheu. */
async function pasteAndConfirm(
  { context, mpesa }: Setup,
  ref: string,
  categoryId: string,
): Promise<void> {
  const prepared = await prepareSms(farmacia(ref), context)
  await confirmSmsImport(
    {
      kind: 'expense',
      amount: 50000,
      accountId: mpesa.id,
      categoryId,
      date: '2026-09-27',
      provider: 'mpesa',
      refHash: prepared.refHash,
      learning: { extraction: prepared.proposal.extraction, answeredKind: false },
    },
    context,
  )
}

async function suggestion(context: ServiceContext, ref = 'NOVA999') {
  const { proposal } = await prepareSms(farmacia(ref), context)
  return proposal.categoryId
}

async function dump(context: ServiceContext): Promise<string> {
  const { database } = context
  return JSON.stringify(await Promise.all(database.tables.map((table) => table.toArray())))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('aprendizagem local do Colar SMS (D61)', () => {
  it('1–5: observa, promove à segunda escolha igual, sugere e despromove quando muda', async () => {
    const setupData = await setup()
    const { context, idOf } = setupData

    // Sem nada aprendido: a sugestão vem do serviço (farmácia → Saúde).
    expect(await suggestion(context)).toMatchObject({ value: idOf('Saúde'), source: 'service' })

    // 1. Primeira correção: só observação, ainda não muda a sugestão.
    await pasteAndConfirm(setupData, 'A1', idOf('Necessidades médicas'))
    const rule = await context.database.smsRules
      .where('[kind+keyType+key]')
      .equals(['category', 'counterparty', 'farmacia x'])
      .first()
    expect(rule).toMatchObject({ value: idOf('Necessidades médicas'), streak: 1 })
    expect(await suggestion(context)).toMatchObject({ value: idOf('Saúde'), source: 'service' })

    // 2–4. Segunda escolha igual: promovida e usada na nova proposta.
    await pasteAndConfirm(setupData, 'A2', idOf('Necessidades médicas'))
    expect(await suggestion(context)).toMatchObject({
      value: idOf('Necessidades médicas'),
      source: 'learned',
    })

    // 5. A pessoa volta a mudar: a preferência deixa logo de ser sugerida.
    await pasteAndConfirm(setupData, 'A3', idOf('Saúde'))
    expect(await suggestion(context)).toMatchObject({ value: idOf('Saúde'), source: 'service' })
  })

  it('6: com as sugestões desligadas não aprende nem usa o que já sabia', async () => {
    const setupData = await setup()
    const { context, idOf } = setupData
    await pasteAndConfirm(setupData, 'B1', idOf('Necessidades médicas'))
    await pasteAndConfirm(setupData, 'B2', idOf('Necessidades médicas'))
    const learned = await context.database.smsRules.toArray()

    await setSmsLearning(false, context)
    expect((await loadSettings(context.database)).smsLearning).toBe(false)
    expect(await suggestion(context)).toMatchObject({ value: idOf('Saúde'), source: 'service' })

    await pasteAndConfirm(setupData, 'B3', idOf('Saúde'))
    // Desligado: nada muda nas preferências (nem é apagado).
    expect(await context.database.smsRules.toArray()).toEqual(learned)

    await setSmsLearning(true, context)
    expect(await suggestion(context)).toMatchObject({
      value: idOf('Necessidades médicas'),
      source: 'learned',
    })
  })

  it('6b: desligado desde o início, nenhuma regra é criada', async () => {
    const setupData = await setup()
    const { context, idOf } = setupData
    await setSmsLearning(false, context)
    await pasteAndConfirm(setupData, 'C1', idOf('Necessidades médicas'))
    await pasteAndConfirm(setupData, 'C2', idOf('Necessidades médicas'))
    expect(await context.database.smsRules.count()).toBe(0)
  })

  it('7: "Apagar preferências aprendidas" apaga tudo e não toca nos movimentos', async () => {
    const setupData = await setup()
    const { context, idOf } = setupData
    await pasteAndConfirm(setupData, 'D1', idOf('Necessidades médicas'))
    await pasteAndConfirm(setupData, 'D2', idOf('Necessidades médicas'))
    expect((await loadSmsPreferences(context)).some((item) => item.established)).toBe(true)
    const movements = await context.database.transactions.toArray()

    await deleteSmsRules(context)

    expect(await context.database.smsRules.count()).toBe(0)
    expect(await loadSmsPreferences(context)).toEqual([])
    expect(await suggestion(context)).toMatchObject({ value: idOf('Saúde'), source: 'service' })
    expect(await context.database.transactions.toArray()).toEqual(movements)
  })

  it('8–9: a cópia de segurança leva as preferências e o outro telemóvel usa-as', async () => {
    const setupData = await setup()
    const { context, idOf } = setupData
    await pasteAndConfirm(setupData, 'E1', idOf('Necessidades médicas'))
    await pasteAndConfirm(setupData, 'E2', idOf('Necessidades médicas'))
    const rules = await context.database.smsRules.toArray()

    const { text } = await exportBackup({}, context)
    expect((JSON.parse(text) as { data: { smsRules: unknown[] } }).data.smsRules).toHaveLength(
      rules.length,
    )

    const { context: other } = await setup()
    const opened = await openBackup(text, null, other)
    if (opened.status !== 'ready') throw new Error('devia abrir')
    await restoreBackup(opened.backup, other)

    expect(await other.database.smsRules.toArray()).toEqual(rules)
    expect(await suggestion(other)).toMatchObject({
      value: idOf('Necessidades médicas'),
      source: 'learned',
    })
  })

  it('10: regras inválidas na cópia são ignoradas; o resto restaura normalmente', async () => {
    const setupData = await setup()
    const { context, idOf } = setupData
    await pasteAndConfirm(setupData, 'F1', idOf('Necessidades médicas'))
    await pasteAndConfirm(setupData, 'F2', idOf('Necessidades médicas'))
    const valid = await context.database.smsRules.toArray()
    const { text } = await exportBackup({}, context)

    const file = JSON.parse(text) as { data: { smsRules: unknown[] } }
    const good = valid[0]
    if (!good) throw new Error('devia haver uma regra')
    file.data.smsRules.push(
      'lixo',
      null,
      { ...good, id: 'x1', kind: 'desconhecido' },
      { ...good, id: 'x2', key: 'outra', value: 'categoria-que-nao-existe' },
      { ...good, id: 'x3', key: 'outra2', streak: 0 },
      { ...good, id: 'x4', kind: 'movement', key: 'outra3', value: 'roubo' },
      { ...good, id: 'x5', key: 'x'.repeat(500) },
    )
    const opened = await openBackup(JSON.stringify(file), null, context)
    if (opened.status !== 'ready') throw new Error('devia abrir')
    expect(opened.backup.data.smsRules).toEqual(valid)

    const { context: other } = await setup()
    await restoreBackup(opened.backup, other)
    expect(await other.database.smsRules.toArray()).toEqual(valid)
    expect(await other.database.transactions.count()).toBe(
      await context.database.transactions.count(),
    )

    // Sem o campo (cópias antigas): abre e restaura sem preferências.
    delete (file.data as { smsRules?: unknown }).smsRules
    const old = await openBackup(JSON.stringify(file), null, other)
    if (old.status !== 'ready') throw new Error('devia abrir')
    expect(old.backup.data.smsRules).toEqual([])
  })

  it('11: nenhuma parte do SMS bruto fica guardada', async () => {
    const setupData = await setup()
    const { context, idOf } = setupData
    await pasteAndConfirm(setupData, 'REF777SEGREDO', idOf('Necessidades médicas'))
    await pasteAndConfirm(setupData, 'REF778SEGREDO', idOf('Necessidades médicas'))

    const everything = await dump(context)
    for (const piece of ['Pagaste', 'REF777SEGREDO', 'REF778SEGREDO', '500,00MT', '27/09/2026']) {
      expect(everything.includes(piece)).toBe(false)
    }
    // Só chaves curtas: nome do comerciante e o serviço.
    const rules = await context.database.smsRules.toArray()
    expect(rules.map((rule) => rule.key).sort()).toEqual(['farmacia x', 'health'])
    for (const rule of rules) {
      expect(Object.keys(rule).sort()).toEqual(
        ['id', 'key', 'keyType', 'kind', 'label', 'streak', 'updatedAt', 'value'].sort(),
      )
    }
  })

  it('12: nada é enviado para fora (sem rede)', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const setupData = await setup()
    const { context, idOf } = setupData
    await pasteAndConfirm(setupData, 'G1', idOf('Necessidades médicas'))
    await pasteAndConfirm(setupData, 'G2', idOf('Necessidades médicas'))
    await suggestion(context)
    await loadSmsPreferences(context)
    await deleteSmsRules(context)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('14: uma preferência nunca grava nem altera movimentos sem confirmação', async () => {
    const setupData = await setup()
    const { context, idOf } = setupData
    await pasteAndConfirm(setupData, 'H1', idOf('Saúde'))
    await pasteAndConfirm(setupData, 'H2', idOf('Necessidades médicas'))
    await pasteAndConfirm(setupData, 'H3', idOf('Necessidades médicas'))
    const before = await context.database.transactions.toArray()

    // Preparar com uma preferência estabelecida não grava nada.
    expect(await suggestion(context)).toMatchObject({ source: 'learned' })
    expect(await context.database.transactions.toArray()).toEqual(before)

    // Mudar a preferência não reclassifica movimentos antigos.
    await pasteAndConfirm(setupData, 'H4', idOf('Saúde'))
    const after = await context.database.transactions.toArray()
    for (const movement of before) {
      expect(after.find((item) => item.id === movement.id)).toEqual(movement)
    }
    const expenses = after.filter((item) => item.type === 'expense')
    const count = (categoryId: string) =>
      expenses.filter((item) => item.categoryId === categoryId).length
    expect(expenses).toHaveLength(4)
    expect(count(idOf('Saúde'))).toBe(2)
    expect(count(idOf('Necessidades médicas'))).toBe(2)
  })

  it('receita: aprende a origem e a resposta à pergunta de tipo, e sugere sem responder', async () => {
    const { context, mpesa } = await setup()
    const received = (ref: string) =>
      `M-Pesa: Recebeste 2.000,00MT de NOME em 27/09/2026. Ref ${ref}.`
    for (const ref of ['R1AAA', 'R2AAA']) {
      const prepared = await prepareSms(received(ref), context)
      await confirmSmsImport(
        {
          kind: 'income',
          amount: 200000,
          accountId: mpesa.id,
          origin: { originName: 'Biscates' },
          date: '2026-09-27',
          provider: 'mpesa',
          refHash: prepared.refHash,
          learning: { extraction: prepared.proposal.extraction, answeredKind: true },
        },
        context,
      )
    }
    const biscates = (await context.database.categories.toArray()).find(
      (category) => category.name === 'Biscates',
    )
    expect(
      (await context.database.transactions.toArray()).filter((item) => item.type === 'income'),
    ).toHaveLength(2)

    const { proposal } = await prepareSms(received('R3AAA'), context)
    expect(proposal.suggestedKind).toBe('income')
    expect(proposal.kind.value).toBeNull()
    expect(proposal.originId).toMatchObject({ value: biscates?.id, source: 'learned' })
  })
})
