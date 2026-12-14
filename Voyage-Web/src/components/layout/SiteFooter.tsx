import { site } from '@/config/site.config'
import { disclaimer, footerNavigation } from '@/content/home'
import { Container } from '@/components/primitives/Container'
import { Surface } from '@/components/primitives/Surface'
import { navLinkClass } from './navLinkClass'

export function SiteFooter() {
  return (
    <Surface as="footer" className="border-t border-border">
      <Container className="flex flex-col gap-5 pt-9 pb-11">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <span className="text-xl font-extrabold text-foreground">{site.name}</span>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-1">
            {footerNavigation.map((link) => (
              <a key={link.label} href={link.href} className={`${navLinkClass} text-[15px] font-semibold`}>{link.label}</a>
            ))}
          </nav>
        </div>
        <p className="caption max-w-[760px] text-muted-foreground">{disclaimer}</p>
      </Container>
    </Surface>
  )
}
