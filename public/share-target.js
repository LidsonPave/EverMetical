/* global self, Response, URL */
/**
 * Partilhar SMS → EverMetical (DS5, SMS_PARSER_SPEC §3). Carregado pelo service worker
 * (workbox.importScripts). O SMS chega por POST — nunca no URL nem no histórico — e fica só na
 * memória do service worker até o ecrã Colar SMS o pedir (uma vez, por pouco tempo). Não é
 * guardado em lado nenhum.
 */
const SHARE_PATH = '/partilhar'
const MAX_AGE_MS = 5 * 60 * 1000
const MAX_LENGTH = 2000
let shared = null

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'POST' || url.pathname !== SHARE_PATH) return
  event.respondWith(
    (async () => {
      shared = null
      try {
        const form = await event.request.formData()
        const text = [form.get('text'), form.get('title')].find(
          (value) => typeof value === 'string' && value.trim() !== '',
        )
        if (text) shared = { text: text.slice(0, MAX_LENGTH), at: Date.now() }
      } catch {
        shared = null
      }
      return Response.redirect(new URL('/#/colar-sms?partilha=1', url).href, 303)
    })(),
  )
})

self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'evermetical:shared-sms') return
  const port = event.ports && event.ports[0]
  const text = shared && Date.now() - shared.at < MAX_AGE_MS ? shared.text : null
  shared = null
  if (port) port.postMessage({ text })
})
