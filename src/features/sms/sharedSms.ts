/**
 * Pede ao service worker o SMS partilhado para a app (DS5). O texto vem por mensagem, nunca pelo
 * URL, e o service worker esquece-o logo a seguir. Sem service worker (ou sem resposta), `null`.
 */
export async function takeSharedSms(timeoutMs = 3000): Promise<string | null> {
  const container = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker
  if (!container) return null
  const worker =
    container.controller ??
    (await Promise.race([
      container.ready.then((registration) => registration.active),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]))
  if (!worker) return null
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    const timer = setTimeout(() => resolve(null), timeoutMs)
    channel.port1.onmessage = (event: MessageEvent<{ text?: unknown }>) => {
      clearTimeout(timer)
      const text = event.data.text
      resolve(typeof text === 'string' && text.trim() !== '' ? text : null)
    }
    worker.postMessage({ type: 'evermetical:shared-sms' }, [channel.port2])
  })
}
