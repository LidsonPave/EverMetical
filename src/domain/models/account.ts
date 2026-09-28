export type AccountType = 'cash' | 'mpesa' | 'emola' | 'mkesh' | 'bank' | 'other'
export type RecordStatus = 'active' | 'archived'

/** Onde está o dinheiro. O saldo é derivado dos movimentos (D26); não há `initialBalance` (D22 RO-10). */
export interface Account {
  id: string
  name: string
  type: AccountType
  status: RecordStatus
  sortOrder: number
  createdAt: string
  updatedAt: string
}
