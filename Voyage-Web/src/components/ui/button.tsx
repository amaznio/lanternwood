import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/**
 * The press target, as the design system draws it: soft-square (8px), sentence case, a 1.33px border, and a focus ring that
 * takes its colour from the surface it sits on. `play` is the one lime call to action: once per view.
 */
export const buttonVariants = cva(
  'inline-flex min-h-(--control-min) items-center justify-center gap-2 rounded-md border-[1.33px] border-transparent font-bold whitespace-nowrap no-underline transition-[filter,background-color] outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'border-primary bg-primary text-primary-foreground hover:brightness-110',
        play: 'border-play bg-play text-(--ink) hover:brightness-105',
        secondary: 'border-secondary bg-secondary text-secondary-foreground hover:brightness-110',
        outline: 'border-input text-foreground hover:bg-accent hover:text-accent-foreground',
        ghost: 'text-foreground hover:bg-accent hover:text-accent-foreground',
        destructive: 'border-destructive bg-destructive text-destructive-foreground hover:brightness-110',
        link: 'min-h-0 px-0 text-foreground underline underline-offset-4',
      },
      size: {
        default: 'px-[18px] py-2.5 text-[15px]',
        sm: 'px-4 py-2 text-[15px]',
        lg: 'px-[38px] py-4 text-[19px]',
        icon: 'size-(--control-min)',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export type ButtonVariants = VariantProps<typeof buttonVariants>

export function Button({ className, variant, size, ...props }: ComponentProps<typeof ButtonPrimitive> & ButtonVariants) {
  return <ButtonPrimitive className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
