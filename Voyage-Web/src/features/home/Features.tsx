import { features } from '@/content/home'
import { Section } from '@/components/primitives/Section'
import { SectionHeading } from '@/components/primitives/SectionHeading'
import { FeatureCard } from './FeatureCard'

export function Features() {
  return (
    <Section id="features" theme="light">
      <SectionHeading eyebrow={features.eyebrow} title={features.title} />
      <ul className="m-0 flex flex-wrap gap-5 p-0">
        {features.items.map((feature) => <FeatureCard key={feature.title} {...feature} />)}
      </ul>
    </Section>
  )
}
