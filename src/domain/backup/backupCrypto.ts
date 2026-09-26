import { ValidationError } from '../errors'
import { fromBase64, randomBytes, toBase64, webCrypto } from '../security/encoding'
import { BACKUP_APP, BACKUP_FORMAT } from './backupFormat'

/**
 * Cópia protegida por palavra-passe (D33, D56): chave PBKDF2-SHA-256 (250 000 iterações, sal
 * aleatório) e cifra autenticada AES-GCM. Sem a palavra-passe, a cópia não abre.
 */
export const BACKUP_ITERATIONS = 250_000
export const BACKUP_PASSWORD_MIN_LENGTH = 6

export interface EncryptedBackup {
  app: typeof BACKUP_APP
  format: typeof BACKUP_FORMAT
  encrypted: true
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string }
  cipher: { name: 'AES-GCM'; iv: string }
  payload: string
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const material = await webCrypto().importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return webCrypto().deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptBackup(
  plainText: string,
  password: string,
  iterations: number = BACKUP_ITERATIONS,
): Promise<EncryptedBackup> {
  if (password.length < BACKUP_PASSWORD_MIN_LENGTH) {
    throw new ValidationError(
      `A palavra-passe tem de ter pelo menos ${BACKUP_PASSWORD_MIN_LENGTH} caracteres.`,
    )
  }
  const salt = randomBytes(16)
  const iv = randomBytes(12)
  const key = await deriveKey(password, salt, iterations)
  const cipherText = await webCrypto().encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(plainText),
  )
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    encrypted: true,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations, salt: toBase64(salt) },
    cipher: { name: 'AES-GCM', iv: toBase64(iv) },
    payload: toBase64(new Uint8Array(cipherText)),
  }
}

export function isEncryptedBackup(value: unknown): value is EncryptedBackup {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return record.app === BACKUP_APP && record.encrypted === true
}

export async function decryptBackup(file: EncryptedBackup, password: string): Promise<string> {
  const { kdf, cipher } = file
  if (
    typeof kdf?.salt !== 'string' ||
    typeof kdf.iterations !== 'number' ||
    kdf.iterations < 1 ||
    kdf.iterations > 10_000_000 ||
    typeof cipher?.iv !== 'string' ||
    typeof file.payload !== 'string'
  ) {
    throw new ValidationError('Esta cópia protegida está danificada.')
  }
  try {
    const key = await deriveKey(password, fromBase64(kdf.salt), kdf.iterations)
    const plain = await webCrypto().decrypt(
      { name: 'AES-GCM', iv: fromBase64(cipher.iv) },
      key,
      fromBase64(file.payload),
    )
    return new TextDecoder().decode(plain)
  } catch {
    throw new ValidationError('Palavra-passe errada (ou a cópia está danificada).')
  }
}
