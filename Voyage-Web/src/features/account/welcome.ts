import { welcomeBack } from '@/content/home'
import type { Session } from '@/services/account'

/** What the hero says to a signed-in player: the words that fit where they are, with their names put in. */
export function welcomeFor(session: Extract<Session, { in: true }>, copy = welcomeBack): { title: string; lede: string } {
  const { character } = session
  const entry = !character ? copy.newPlayer : character.online ? copy.inGame : copy.returning
  const fill = (text: string) => text.replaceAll('{character}', character?.name ?? '').replaceAll('{id}', session.name)
  return { title: fill(entry.title), lede: fill(entry.lede) }
}
