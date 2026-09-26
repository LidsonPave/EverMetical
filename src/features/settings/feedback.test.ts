// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { buildFeedbackMailto, feedbackBody } from './feedback'

describe('Enviar opinião (D54)', () => {
  it('junta a mensagem, a nota e a versão', () => {
    expect(feedbackBody({ message: '  Gostei muito!  ', rating: 4, version: '2.0.0' })).toBe(
      'Gostei muito!\n\nNota: ★★★★☆ (4 de 5)\nVersão da app: 2.0.0',
    )
    expect(feedbackBody({ message: 'Ok', rating: null, version: '2.0.0' })).toBe(
      'Ok\n\nNota: sem nota\nVersão da app: 2.0.0',
    )
  })

  it('abre o e-mail para o suporte, com assunto e texto codificados', () => {
    const url = buildFeedbackMailto({ message: 'Olá & obrigado', rating: 5, version: '2.0.0' })
    expect(
      url.startsWith('mailto:everymetical.suporte@gmail.com?subject=Opini%C3%A3o%20sobre'),
    ).toBe(true)
    expect(decodeURIComponent(url.split('&body=')[1] ?? '')).toBe(
      'Olá & obrigado\n\nNota: ★★★★★ (5 de 5)\nVersão da app: 2.0.0',
    )
  })
})
