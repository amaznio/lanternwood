import type { Step } from '@/content/types'
import { Card } from '@/components/ui/card'

/** Numbered steps, each on its own paper card. */
export function StepList({ steps }: { steps: readonly Step[] }) {
  return (
    <ol className="m-0 flex flex-wrap gap-5 p-0">
      {steps.map((step, index) => (
        <li key={step.title} className="min-w-0 flex-[1_1_260px] list-none">
          <Card theme="light" className="flex h-full flex-col gap-3 p-7">
            <p className="font-mono text-[40px] leading-none text-foreground">{String(index + 1).padStart(2, '0')}</p>
            <h3 className="h3 text-foreground">{step.title}</h3>
            <p className="body-paper text-muted-foreground">{step.description}</p>
          </Card>
        </li>
      ))}
    </ol>
  )
}
