import { CharacterAvatar } from '@/features/account/CharacterAvatar'
import type { AvatarDrawer } from '@/services/avatar'
import type { RankedCharacter } from '@/services/rankings'

const head = 'label px-3 py-3 text-muted-foreground uppercase'

/** The characters, a row each: rank, name (with a dot when they are in the game), job, level, experience and fame. */
export function RankTable({ characters, draw }: { characters: readonly RankedCharacter[]; draw?: AvatarDrawer }) {
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b border-border">
          <th scope="col" className={`${head} w-16 text-left`}>Rank</th>
          <th scope="col" className={`${head} text-left`}>Character</th>
          <th scope="col" className={`${head} text-left max-sm:hidden`}>Job</th>
          <th scope="col" className={`${head} text-right`}>Level</th>
          <th scope="col" className={`${head} text-right max-md:hidden`}>Experience</th>
          <th scope="col" className={`${head} text-right max-md:hidden`}>Fame</th>
        </tr>
      </thead>
      <tbody>
        {characters.map((c) => (
          <tr key={c.rank} className="border-b border-border last:border-0">
            <td className="px-3 py-3 font-extrabold">{c.rank}</td>
            <td className="px-3 py-2">
              <div className="flex items-center gap-3">
                <div className="w-14 flex-none">
                  {c.look
                    ? <CharacterAvatar look={c.look} name={c.name} scale={2} draw={draw} />
                    : <div aria-hidden="true" className="aspect-[2/3] w-full rounded-md bg-placeholder" />}
                </div>
                <div className="flex flex-col items-start">
                  <span className="flex flex-wrap items-center gap-x-2 font-extrabold">
                    {c.name}
                    {c.online && <span className="inline-flex items-center gap-1.5 caption font-normal text-muted-foreground"><span aria-hidden="true" className="size-2 rounded-full bg-primary" />Online</span>}
                  </span>
                  <span className="caption text-muted-foreground sm:hidden">{c.job}</span>
                </div>
              </div>
            </td>
            <td className="px-3 py-3 max-sm:hidden">{c.job}</td>
            <td className="px-3 py-3 text-right font-bold">{c.level}</td>
            <td className="px-3 py-3 text-right max-md:hidden">{c.exp.toLocaleString('en')}</td>
            <td className="px-3 py-3 text-right max-md:hidden">{c.fame.toLocaleString('en')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
