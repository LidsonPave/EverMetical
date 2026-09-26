import { UserRound } from 'lucide-react'

const SIZES = {
  md: { box: 'size-11', text: 'text-lg', icon: 22 },
  lg: { box: 'size-16', text: 'text-2xl', icon: 30 },
} as const

interface AvatarProps {
  name?: string
  photo?: string
  size?: keyof typeof SIZES
  /** Texto alternativo da foto; vazio quando o contexto já diz o que é. */
  alt?: string
}

/** A foto do perfil ou, sem ela, a inicial do nome num círculo verde (D54). */
export function Avatar({ name, photo, size = 'md', alt = '' }: AvatarProps) {
  const style = SIZES[size]
  if (photo) {
    return (
      <img
        src={photo}
        alt={alt}
        className={`${style.box} shrink-0 rounded-full border border-border object-cover`}
      />
    )
  }
  const initial = name?.trim().charAt(0).toLocaleUpperCase('pt')
  return (
    <span
      aria-hidden="true"
      className={`${style.box} ${style.text} flex shrink-0 items-center justify-center rounded-full bg-primary font-bold text-on-accent`}
    >
      {initial ? initial : <UserRound size={style.icon} />}
    </span>
  )
}
