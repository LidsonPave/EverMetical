/** Falha ao ler ou gravar dados locais (IndexedDB). Ver docs/ARCHITECTURE.md §9. */
export class StorageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'StorageError'
  }
}

/** Dados inválidos para uma operação. A mensagem é mostrada ao utilizador, em linguagem simples. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}
