import type { ButtonHTMLAttributes } from 'react'

type ButtonVariant = 'primary' | 'text' | 'highlight' | 'danger' | 'dangerText'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-accent disabled:bg-border disabled:text-muted',
  text: 'bg-transparent text-primary',
  highlight: 'bg-highlight text-brand-petrol',
  danger: 'bg-danger text-on-accent disabled:bg-border disabled:text-muted',
  dangerText: 'bg-transparent text-danger',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
}

/** Botão do Design System: área de toque ≥ 48 px e foco visível. */
export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`min-h-12 w-full rounded-2xl px-4 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${variants[variant]} ${className}`}
      {...props}
    />
  )
}
