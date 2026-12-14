import { gameplay } from '@/content/home'
import { Section } from '@/components/primitives/Section'
import { SectionHeading } from '@/components/primitives/SectionHeading'
import { GameplayStep } from './GameplayStep'

export function Gameplay() {
  return (
    <Section id="gameplay" level="raised" gap="gap-18" padding="pt-22 pb-24">
      <SectionHeading eyebrow={gameplay.eyebrow} title={gameplay.title} />
      {gameplay.items.map((entry, index) => (
        <GameplayStep key={entry.title} number={index + 1} reversed={index % 2 === 1} {...entry} />
      ))}
    </Section>
  )
}
