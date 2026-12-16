import { serverInfo } from '@/content/home'
import { site } from '@/config/site.config'
import type { Rates } from '@/services/serverStatus'
import { Card } from '@/components/ui/card'
import { LinkButton } from '@/components/ui/link-button'
import { KeyValueList } from '@/components/primitives/KeyValueList'
import { PlayButton } from '@/components/primitives/PlayButton'
import { Section } from '@/components/primitives/Section'
import { SectionHeading } from '@/components/primitives/SectionHeading'
import { resolveInfoRows } from './rates'

export function ServerInfo({ rates }: { rates: Rates | null }) {
  return (
    <Section id="info" className="flex-row flex-wrap items-start gap-x-18 gap-y-12">
      <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-5">
        <SectionHeading eyebrow={serverInfo.eyebrow} title={serverInfo.title} className="[&_h2]:max-w-[520px]" />
        <p className="max-w-[480px] text-lg leading-[1.55] text-foreground">{serverInfo.lede}</p>
        <div className="flex flex-wrap gap-3.5 pt-2">
          <PlayButton label="Play now" />
          <LinkButton href={site.links.rules} variant="outline">{serverInfo.rulesLabel}</LinkButton>
        </div>
      </div>
      <Card theme="light" className="min-w-0 flex-[1_1_440px] px-5 pt-2 pb-3.5 sm:px-7">
        <KeyValueList rows={resolveInfoRows(serverInfo.rows, rates)} />
      </Card>
    </Section>
  )
}
