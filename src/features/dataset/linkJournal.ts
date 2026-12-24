/** Diário da ligação: só nomes e passos, nunca valores financeiros nem PIN. */
export const JOURNAL_KEY = 'evermetical:link-journal:v1'
export const PREVIOUS_KEY = 'evermetical:dataset-previous:v1'

export type LinkStep = 'started' | 'backup-verified' | 'copied' | 'verified' | 'activated'

export interface LinkJournal {
  from: string
  to: string
  step: LinkStep
  /** Impressão do conteúdo copiado (SHA-256), para reconhecer uma cópia nossa interrompida. */
  fingerprint?: string
  at: string
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function store(): Store | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function readJournal(storage: Store | null = store()): LinkJournal | null {
  try {
    const raw = storage?.getItem(JOURNAL_KEY)
    if (!raw) return null
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const j = value as Partial<LinkJournal>
    if (typeof j.from !== 'string' || typeof j.to !== 'string' || typeof j.step !== 'string')
      return null
    return j as LinkJournal
  } catch {
    return null
  }
}

export function writeJournal(entry: LinkJournal, storage: Store | null = store()): void {
  try {
    storage?.setItem(JOURNAL_KEY, JSON.stringify(entry))
  } catch {
    /* o diário é um auxiliar de recuperação; falhar a escrever não pode alterar dados */
  }
}

export function clearJournal(storage: Store | null = store()): void {
  try {
    storage?.removeItem(JOURNAL_KEY)
  } catch {
    /* ver acima */
  }
}

/** Dataset que estava activo antes da ligação, para «Desfazer ligação». */
export function readPrevious(storage: Store | null = store()): string | null {
  try {
    return storage?.getItem(PREVIOUS_KEY) ?? null
  } catch {
    return null
  }
}

export function writePrevious(name: string, storage: Store | null = store()): void {
  try {
    storage?.setItem(PREVIOUS_KEY, name)
  } catch {
    /* ver acima */
  }
}
