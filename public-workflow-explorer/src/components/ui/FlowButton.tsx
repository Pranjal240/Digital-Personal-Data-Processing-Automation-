/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React from 'react'
import { ArrowRight, type LucideIcon } from 'lucide-react'
import { cn } from '../../lib/utils'

export interface FlowButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  text?: string
  icon?: LucideIcon
  size?: 'sm' | 'md' | 'lg'
  variant?: 'default' | 'accent' | 'subtle'
  href?: string
  target?: string
  rel?: string
}

/** Flat button: colour change on hover and press, nothing moves. */
export const FlowButton: React.FC<FlowButtonProps> = ({
  text,
  children,
  icon: Icon = ArrowRight,
  size = 'md',
  variant = 'default',
  href,
  target,
  rel,
  className,
  ...props
}) => {
  const content = text || children

  const sizeClasses = {
    sm: 'min-h-[32px] px-3 text-xs',
    md: 'min-h-[38px] px-4 text-sm',
    lg: 'min-h-[44px] px-5 text-sm',
  }

  const variantClasses = {
    default: 'border-[var(--border-strong)] text-[var(--text)] hover:bg-[var(--surface-3)]',
    accent: 'border-[var(--trace-self)] text-[var(--trace-self)] hover:bg-[var(--surface-3)]',
    subtle: 'border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--surface-3)] hover:text-[var(--text)]',
  }

  const base = cn(
    'inline-flex items-center justify-center gap-1.5 rounded-lg border bg-transparent font-semibold whitespace-nowrap',
    'transition-colors duration-150 ease-out cursor-pointer',
    sizeClasses[size],
    variantClasses[variant],
    className
  )

  const inner = (
    <>
      <span className="flex items-center gap-1.5">{content}</span>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden />
    </>
  )

  if (href) {
    return (
      <a href={href} target={target} rel={rel} className={base}>
        {inner}
      </a>
    )
  }

  return (
    <button className={base} {...props}>
      {inner}
    </button>
  )
}
