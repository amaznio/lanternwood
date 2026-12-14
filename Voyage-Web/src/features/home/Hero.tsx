import { hero } from "@/content/home";
import type { ServerStatus } from "@/services/serverStatus";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/primitives/Container";
import { ImageFrame } from "@/components/primitives/ImageFrame";
import { Stamp } from "@/components/primitives/Stamp";
import { CharacterCard } from "@/features/account/CharacterCard";
import { useAccount } from "@/hooks/useAccount";
import { Surface } from "@/components/primitives/Surface";
import { WelcomeBack } from "@/features/account/WelcomeBack";
import { Pitch } from "./Pitch";
import { RatesStrip } from "./RatesStrip";

/** The first screen: what the server is, how to start, and its rates. It shows the status it is given. */
export function Hero({ status }: { status: ServerStatus }) {
  const { session } = useAccount();
  return (
    <Surface as="section" id="top" className="scroll-mt-4">
      <Container className="flex flex-col gap-14 py-18">
        <div className="flex flex-wrap items-center gap-12">
          {session.in ? (
            <WelcomeBack session={session} />
          ) : (
            <Pitch status={status} />
          )}
          <div className="relative min-w-0 flex-[1_1_440px]">
            {session.in ? (
              <Card theme="light" className="p-3.5">
                <CharacterCard character={session.character} />
              </Card>
            ) : (
              <Card theme="light" className="overflow-hidden px-3.5 pt-3.5">
                <ImageFrame picture={hero.screenshot} />
                <div className="flex flex-wrap justify-between gap-2 px-0.5 pt-3 pb-3.5">
                  <span className="label font-bold text-foreground uppercase">
                    {hero.screenshotMeta.size}
                  </span>
                  <span className="label text-muted-foreground uppercase">
                    {hero.screenshotMeta.place}
                  </span>
                </div>
              </Card>
            )}
            {!session.in && (
              <Stamp className="absolute top-6.5 right-6.5">{hero.stamp}</Stamp>
            )}
          </div>
        </div>
        <RatesStrip live={status.rates} />
      </Container>
    </Surface>
  );
}
