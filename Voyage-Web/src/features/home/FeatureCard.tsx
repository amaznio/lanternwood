import type { Feature } from '@/content/types'
import { Card } from '@/components/ui/card'
import { ImageFrame } from '@/components/primitives/ImageFrame'

export function FeatureCard({ title, description, art }: Feature) {
  return (
    <li className="min-w-0 flex-[1_1_300px] list-none">
      <Card className="flex h-full flex-col gap-3.5 p-6">
        <ImageFrame picture={art} aspect="1 / 1" className="w-14" />
        <h3 className="h3 text-foreground">{title}</h3>
        <p className="ui text-muted-foreground">{description}</p>
      </Card>
    </li>
  )
}
