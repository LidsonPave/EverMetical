/**
 * Impressão digital / bloqueio do telemóvel via WebAuthn (D55), sem servidor: cria-se uma
 * credencial do próprio telemóvel e, para desbloquear, pede-se ao telemóvel que confirme a pessoa
 * (impressão digital, rosto ou o código/padrão do telemóvel — a janela é do sistema).
 * Só funciona em endereço seguro (https ou localhost).
 */

const TIMEOUT_MS = 60_000

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return bytes
}

function toBase64Url(buffer: ArrayBuffer): string {
  let text = ''
  for (const byte of new Uint8Array(buffer)) text += String.fromCharCode(byte)
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const text = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
  const bytes = new Uint8Array(text.length)
  for (let index = 0; index < text.length; index += 1) bytes[index] = text.charCodeAt(index)
  return bytes
}

/** O navegador conhece WebAuthn e o endereço é seguro. */
export function biometricsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    typeof window.PublicKeyCredential === 'function' &&
    typeof navigator.credentials?.create === 'function'
  )
}

/** Há impressão digital ou bloqueio de ecrã configurado neste telemóvel. */
export async function biometricsAvailable(): Promise<boolean> {
  if (!biometricsSupported()) return false
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}

/** Regista a impressão digital; devolve o id da credencial para guardar nas configurações. */
export async function registerBiometrics(displayName: string): Promise<string> {
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32),
      rp: { name: 'EverMetical' },
      user: {
        id: randomBytes(16),
        name: 'evermetical',
        displayName: displayName || 'EverMetical',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'discouraged',
      },
      attestation: 'none',
      timeout: TIMEOUT_MS,
    },
  })
  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error('O telemóvel não criou a credencial.')
  }
  return toBase64Url(credential.rawId)
}

/** A flag "UV" (bit 2) dos dados do autenticador: o telemóvel confirmou mesmo a pessoa. */
function userVerified(authenticatorData: ArrayBuffer): boolean {
  const flags = new Uint8Array(authenticatorData)[32] ?? 0
  return (flags & 0x04) !== 0
}

/**
 * Pede ao telemóvel para confirmar a pessoa. `false` quando a pessoa cancela ou toca fora da
 * janela (a app mostra então o botão Desbloquear).
 */
export async function verifyBiometrics(credentialId: string): Promise<boolean> {
  try {
    const credential = await navigator.credentials.get({
      publicKey: {
        challenge: randomBytes(32),
        allowCredentials: [
          { type: 'public-key', id: fromBase64Url(credentialId), transports: ['internal'] },
        ],
        userVerification: 'required',
        timeout: TIMEOUT_MS,
      },
    })
    if (!(credential instanceof PublicKeyCredential)) return false
    const response = credential.response as AuthenticatorAssertionResponse
    return userVerified(response.authenticatorData)
  } catch {
    return false
  }
}
