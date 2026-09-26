import { ValidationError } from '../../domain/errors'

/** Lado da foto guardada, em píxeis: chega para o ecrã e fica leve (poucas dezenas de KB). */
export const AVATAR_SIZE = 256

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new ValidationError('Não foi possível abrir esta imagem.'))
    image.src = url
  })
}

/**
 * Recorta a imagem ao centro em quadrado e reduz para AVATAR_SIZE (JPEG).
 * Tudo acontece no telemóvel; a imagem original não é guardada nem enviada.
 */
export async function resizeToAvatar(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new ValidationError('Escolhe uma imagem (foto da galeria ou da câmara).')
  }
  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const side = Math.min(image.naturalWidth, image.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = AVATAR_SIZE
    canvas.height = AVATAR_SIZE
    const context = canvas.getContext('2d')
    if (!context || side === 0) {
      throw new ValidationError('Não foi possível abrir esta imagem.')
    }
    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      AVATAR_SIZE,
      AVATAR_SIZE,
    )
    return canvas.toDataURL('image/jpeg', 0.85)
  } finally {
    URL.revokeObjectURL(url)
  }
}
