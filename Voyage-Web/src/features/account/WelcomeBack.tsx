import type { Session } from "@/services/account";
import { welcomeFor } from "./welcome";

/** What the hero says to a signed-in player in place of the pitch for a visitor. */
export function WelcomeBack({
  session,
}: {
  session: Extract<Session, { in: true }>;
}) {
  const { title, lede } = welcomeFor(session);
  return (
    <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-6">
      <h1 className="display text-[clamp(2.5rem,11.5vw,3.75rem)]! text-foreground">{title}</h1>
      <p className="max-w-[560px] text-[19px] leading-[1.55] text-muted-foreground">
        {lede}
      </p>
    </div>
  );
}
