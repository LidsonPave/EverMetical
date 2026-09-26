import Dexie, { type Table } from 'dexie'
import type { AppSettings } from '../../domain/models/settings'

export type EverMeticalDatabase = Dexie & {
  settings: Table<AppSettings, AppSettings['id']>
}

export const DATABASE_NAME = 'evermetical'

/**
 * Schema versionado (docs/DATABASE.md — Migrations).
 * Regra: nunca alterar uma versão já publicada; cada mudança é uma versão nova.
 *
 * Versão 1 — configurações da aplicação.
 * As restantes entidades entram nas fases respectivas (o orçamento só depois da D22).
 */
export function createDatabase(name: string = DATABASE_NAME): EverMeticalDatabase {
  const database = new Dexie(name) as EverMeticalDatabase
  database.version(1).stores({
    settings: 'id',
  })
  return database
}

export const db = createDatabase()
