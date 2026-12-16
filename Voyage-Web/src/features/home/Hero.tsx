import { hero } from "@/content/home";
import type { ServerStatus } from "@/services/serverStatus";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/primitives/Container";
import { ImageFrame } from "@/components/primitives/ImageFrame";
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
    <Surface as="section" id="top" className="scroll-mt-20">
      <Container className="flex flex-col gap-10 py-10 md:gap-14 md:py-18">
        <div className="flex flex-wrap items-center gap-8 md:gap-12">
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
              <ImageFrame picture={hero.screenshot} aspect="2576 / 1186" className="rounded-xl" />
            )}
          </div>
        </div>
        <RatesStrip live={status.rates} />
      </Container>
    </Surface>
  );
}
