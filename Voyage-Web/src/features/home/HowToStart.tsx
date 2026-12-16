import { howToStart } from '@/content/home'
import { PlayButton } from '@/components/primitives/PlayButton'
import { Section } from '@/components/primitives/Section'
import { SectionHeading } from '@/components/primitives/SectionHeading'
import { StepList } from './StepList'

export function HowToStart() {
  return (
    <Section id="start" level="raised" gap="gap-10" padding="pt-14 pb-14 md:pt-22 md:pb-22">
      <SectionHeading eyebrow={howToStart.eyebrow} title={howToStart.title} />
      <StepList steps={howToStart.steps} />
      <div className="flex flex-col items-start gap-4.5 border-t border-border pt-6">
        <h2 className="text-[40px] leading-[1.1] font-extrabold text-foreground">{howToStart.closing}</h2>
        <PlayButton size="lg" label="Play now" />
      </div>
    </Section>
  )
}
