/** Base64 simples (sem dependências) para guardar bytes em texto. */
export function toBase64(bytes: Uint8Array): string {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text)
}

export function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const text = atob(value)
  const bytes = new Uint8Array(text.length)
  for (let index = 0; index < text.length; index += 1) bytes[index] = text.charCodeAt(index)
  return bytes
}

export function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length)
  globalThis.crypto.getRandomValues(bytes)
  return bytes
}

export function webCrypto(): SubtleCrypto {
  const value = globalThis.crypto?.subtle as SubtleCrypto | undefined
  if (!value) {
    throw new Error('Este navegador não tem Web Crypto (precisa de https ou localhost).')
  }
  return value
}
