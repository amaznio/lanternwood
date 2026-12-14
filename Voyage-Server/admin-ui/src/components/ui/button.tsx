import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

/**
 * The press target as the design system draws it (8px corners, sentence case, a 1.33px border, bold), at the admin's
 * density: the controls are 36px, 32px and 28px tall instead of the website's 44px.
 */
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border-[1.33px] border-transparent font-bold whitespace-nowrap no-underline transition-[filter,background-color] outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "border-primary bg-primary text-primary-foreground hover:brightness-110",
        play: "border-play bg-play text-(--ink) hover:brightness-105",
        outline: "border-input bg-transparent text-foreground hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent",
        secondary: "border-secondary bg-secondary text-secondary-foreground hover:brightness-110",
        ghost: "text-foreground hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent",
        destructive: "border-destructive bg-transparent text-destructive hover:bg-destructive hover:text-destructive-foreground",
        link: "text-foreground underline underline-offset-4",
      },
      size: {
        default: "h-9 px-4 text-[15px]",
        xs: "h-7 px-2.5 text-[13px]",
        sm: "h-8 px-3.5 text-sm",
        lg: "h-11 px-6 text-base",
        icon: "size-9",
        "icon-xs": "size-7",
        "icon-sm": "size-8",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
