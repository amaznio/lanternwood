import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** A panel that slides in from the edge over the page (Base UI's dialog: it traps focus, closes on Escape, locks the page's scroll). */
export const Sheet = DialogPrimitive.Root
export const SheetTrigger = DialogPrimitive.Trigger
export const SheetClose = DialogPrimitive.Close

/**
 * The panel and the dim behind it. `theme` is for a panel opened from a dark or light band: it renders outside the
 * band, so it has to say which colours it takes.
 */
export function SheetContent({ className, children, theme = 'dark', ...props }: ComponentProps<typeof DialogPrimitive.Popup> & { theme?: 'dark' | 'light' }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className="fixed inset-0 z-40 bg-black/60 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
      <DialogPrimitive.Popup
        data-theme={theme}
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-[min(22rem,100%)] flex-col gap-6 overflow-y-auto border-l border-border bg-background p-5 text-foreground shadow-card outline-none transition-transform duration-200 data-ending-style:translate-x-full data-starting-style:translate-x-full motion-reduce:transition-none',
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close aria-label="Close" className="absolute top-3 right-3 inline-flex size-11 items-center justify-center rounded-md text-foreground outline-none hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          <X aria-hidden="true" className="size-5" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  )
}

export function SheetTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn('text-xl font-extrabold', className)} {...props} />
}
