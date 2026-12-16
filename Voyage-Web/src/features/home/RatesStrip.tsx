import { rates } from '@/content/home'
import type { Rates } from '@/services/serverStatus'
import { Card } from '@/components/ui/card'
import { Stat } from '@/components/primitives/Stat'
import { resolveRates } from './rates'

/** The server's rates on a paper card: one Stat for each, with the server's own numbers when they are known. */
export function RatesStrip({ live }: { live: Rates | null }) {
  return (
    <Card theme="light" className="flex flex-col gap-3.5 px-5 pt-5.5 pb-6 sm:px-7">
      <h2 className="h3 border-b border-border pb-3 text-foreground">{rates.heading}</h2>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        {resolveRates(rates.items, live).map((rate) => <Stat key={rate.unit} {...rate} />)}
      </div>
    </Card>
  )
}
