import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// No telemóvel (Termux) gravar e voltar a ler a base de dados pode passar de 1 s (o limite por
// defeito de findBy/waitFor). 10 s evita falsos erros; no CI a espera acaba muito antes.
configure({ asyncUtilTimeout: 10000 })

afterEach(() => {
  cleanup()
})
