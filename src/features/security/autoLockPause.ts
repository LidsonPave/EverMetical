/**
 * Janelas do sistema (galeria, câmara, impressão digital ao activar) podem pôr a app em segundo
 * plano por instantes. Antes de as abrir, pausa-se o bloqueio automático até a app voltar.
 */
let paused = false

export function pauseAutoLock(): void {
  paused = true
}

/** Devolve se estava pausado e limpa a pausa (chamado quando a app volta ao ecrã). */
export function consumeAutoLockPause(): boolean {
  const was = paused
  paused = false
  return was
}
