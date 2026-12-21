/** Fundação da sincronização. Não activar antes de isolar a base local por utilizador. */
export type VaultRevision = { userId: string; revision: number; ciphertext: string }

/** Uma revisão diferente significa que outro dispositivo já escreveu. Nunca sobrescrever. */
export function validateNextRevision(expected: VaultRevision, remote: VaultRevision): void {
  if (expected.userId !== remote.userId)
    throw new Error('Tentativa de cruzar dados de utilizadores')
  if (!Number.isSafeInteger(remote.revision) || remote.revision < 0)
    throw new Error('Revisão inválida')
  if (expected.revision !== remote.revision)
    throw new Error('Conflito de sincronização: é necessário rever os dados')
}

/** Chave de uma cache isolada; nunca utilizar email como identificador. */
export function userDatabaseName(userId: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    throw new Error('Identificador de utilizador inválido')
  }
  return `evermetical-user-${userId.toLowerCase()}`
}

/** Uma conta pode guardar o seu cofre apenas com autenticação válida e cache dedicada. */
export function canStartSync(params: {
  authenticatedUserId?: string
  activeCacheUserId?: string
  online: boolean
}): boolean {
  return Boolean(
    params.online &&
    params.authenticatedUserId &&
    params.authenticatedUserId === params.activeCacheUserId,
  )
}
