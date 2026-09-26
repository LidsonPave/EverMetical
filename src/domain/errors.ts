/** Falha ao ler ou gravar dados locais (IndexedDB). Ver docs/ARCHITECTURE.md §9. */
export class StorageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'StorageError'
  }
}
