import type { BackupFile } from '../../domain/backup/backupFormat'

/** Uma comparação apenas de leitura. Nunca escolhe nem mistura versões automaticamente. */
export interface TableDifference {
  label: string
  local: number
  online: number
  onlyLocal: number
  onlyOnline: number
  changed: number
}

const TABLES = [
  ['accounts', 'Contas'],
  ['categoryGroups', 'Grupos'],
  ['categories', 'Envelopes e origens'],
  ['transactions', 'Movimentos'],
  ['transfers', 'Transferências'],
  ['monthlyAssignments', 'Distribuições'],
  ['debts', 'Dívidas'],
  ['xitiqueGroups', 'Xitique'],
  ['smsRules', 'Regras de SMS'],
  ['savingsChallenges', 'Desafios de poupança'],
  ['savingsDeposits', 'Depósitos dos desafios'],
] as const

type Row = { id: string }

/** IDs e contagens: nenhum nome, valor ou conteúdo financeiro é mostrado. */
export function compareBackups(local: BackupFile, online: BackupFile): TableDifference[] {
  return TABLES.map(([table, label]) => {
    const localRows = (local.data[table] ?? []) as readonly Row[]
    const onlineRows = (online.data[table] ?? []) as readonly Row[]
    const left = new Map(localRows.map((item) => [item.id, JSON.stringify(item)]))
    const right = new Map(onlineRows.map((item) => [item.id, JSON.stringify(item)]))
    let onlyLocal = 0
    let onlyOnline = 0
    let changed = 0
    for (const [id, value] of left) {
      if (!right.has(id)) onlyLocal++
      else if (right.get(id) !== value) changed++
    }
    for (const id of right.keys()) if (!left.has(id)) onlyOnline++
    return { label, local: left.size, online: right.size, onlyLocal, onlyOnline, changed }
  })
}
