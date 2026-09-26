/// <reference types="node" />
import 'fake-indexeddb/auto'
import { webcrypto } from 'node:crypto'
import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// No telemóvel (Termux) gravar e voltar a ler a base de dados pode passar de 1 s (o limite por
// defeito de findBy/waitFor). 10 s evita falsos erros; no CI a espera acaba muito antes.
configure({ asyncUtilTimeout: 10000 })

// O jsdom não traz Web Crypto (crypto.subtle), usado pelo PIN e pelas cópias protegidas.
if (!(globalThis.crypto as Crypto | undefined)?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
}

afterEach(() => {
  cleanup()
})
