/**
 * PIN da app (D55, docs/SECURITY.md §2): nunca é guardado como está. Guarda-se só o resultado de
 * PBKDF2-SHA-256 com sal aleatório. O limite de tentativas (lockoutSeconds) é a protecção principal
 * contra quem tenta adivinhar no ecrã.
 */

import { fromBase64, randomBytes, toBase64, webCrypto } from './encoding'

export const PIN_MIN_LENGTH = 4
export const PIN_MAX_LENGTH = 6
export const PIN_ITERATIONS = 100_000

/** Tentativas erradas seguidas antes de a app pedir para esperar. */
export const PIN_FREE_ATTEMPTS = 5
const FIRST_WAIT_SECONDS = 30
const MAX_WAIT_SECONDS = 15 * 60

export interface StoredPin {
  hash: string
  salt: string
  iterations: number
  length: number
}

export function isValidPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_MIN_LENGTH},${PIN_MAX_LENGTH}}$`).test(pin)
}

async function derive(
  pin: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<string> {
  const key = await webCrypto().importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await webCrypto().deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    key,
    256,
  )
  return toBase64(new Uint8Array(bits))
}

export async function hashPin(
  pin: string,
  iterations: number = PIN_ITERATIONS,
): Promise<StoredPin> {
  const salt = randomBytes(16)
  return {
    hash: await derive(pin, salt, iterations),
    salt: toBase64(salt),
    iterations,
    length: pin.length,
  }
}

/** Compara sem parar no primeiro carácter diferente. */
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let difference = 0
  for (let index = 0; index < a.length; index += 1) {
    difference |= a.charCodeAt(index) ^ b.charCodeAt(index)
  }
  return difference === 0
}

export async function verifyPin(pin: string, stored: StoredPin): Promise<boolean> {
  if (!isValidPin(pin)) return false
  return sameText(await derive(pin, fromBase64(stored.salt), stored.iterations), stored.hash)
}

/** Espera depois de `failures` erros seguidos: 0 até 5; depois 30 s, 60 s, 120 s… até 15 min. */
export function lockoutSeconds(failures: number): number {
  if (failures < PIN_FREE_ATTEMPTS) return 0
  return Math.min(FIRST_WAIT_SECONDS * 2 ** (failures - PIN_FREE_ATTEMPTS), MAX_WAIT_SECONDS)
}
