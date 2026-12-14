import { site } from '@/config/site.config'

/** The server's name, with the lime dot, linking to the top of the page. */
export function Brand({ href = '#top' }: { href?: string }) {
  return (
    <a href={href} className="inline-flex items-center gap-2.5 text-[22px] font-extrabold tracking-[0.02em] text-foreground no-underline outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
      <span aria-hidden="true" className="size-3.5 rounded-full bg-play" />
      {site.name}
    </a>
  )
}
