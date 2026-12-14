import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { buttonVariants, type ButtonVariants } from './button'

/** A link that looks like a Button: for going somewhere, where a Button is for doing something. */
export function LinkButton({ className, variant, size, ...props }: ComponentProps<'a'> & ButtonVariants) {
  return <a className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
