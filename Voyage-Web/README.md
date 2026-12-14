# Voyage-Web

The Voyage homepage: a static React site (Vite, React 19, TypeScript, Tailwind v4, shadcn/ui on Base UI) in the
Lanternwood – Graphite Lime theme. `npm run build` writes `dist/`, which Voyage-Client serves at `/` (the game is at `/play/`).

```sh
npm install
npm run dev        # http://localhost:5174
npm run build      # typecheck, then dist/
npm test
```

## Making it yours

| To change | Edit |
|---|---|
| The server's name, title, links to the game, Discord, rules; the live counter's address | `src/config/site.config.ts` |
| The words of every section: hero, rates, features, gameplay, server info, steps, navigation, footer | `src/content/home.ts` |
| The look: colours, type, radius, spacing | `src/theme/tokens.css` and `src/theme/globals.css`: replace both with a new design-system export (see `src/theme/README.md`) |
| A picture (screenshots, feature art) | give its entry in `content/home.ts` a `src`; until then a placeholder frame shows |

The name is used everywhere from `site.name`, so renaming the server is one line.

## Layout of the code

```
src/
  config/       site.config.ts (what the owner sets), types.ts
  content/      home.ts (the copy, typed), types.ts
  theme/        tokens.css, globals.css  <- the design system's export, replaced whole to re-theme
  components/
    ui/         Button, LinkButton, Card: the shadcn layer, in the theme's terms
    primitives/ Surface, Section, Container, SectionHeading, Stat, KeyValueList, ImageFrame, Stamp, PlayButton
    layout/     SiteHeader, SiteFooter, Brand, MainNav, NavMenu
  features/home/  Hero, Features, Gameplay, ServerInfo, HowToStart and their parts
  services/     ServerStatusService (an interface) and its implementations
  hooks/        useServerStatus
  pages/        HomePage
```

## How it follows SOLID

- **Single responsibility.** A component draws one thing; the copy is in `content/`, the settings in `config/`, the
  fetching in `services/` and `hooks/`.
- **Open/closed.** A new feature, step or navigation entry is a new row in `content/home.ts`; no component changes.
  Variants are `cva` variants, not copies of a component.
- **Liskov.** `Surface`, `Card` and `LinkButton` accept what the element they wrap accepts.
- **Interface segregation.** Each component takes only the props it uses (`Stat` takes a `Rate`, not the whole page).
- **Dependency inversion.** The hero depends on `ServerStatusService`, not on `fetch`; the app picks the
  implementation from `site.statusUrl`, and tests pass a fake.

## The live counter

`statusUrl` in `site.config.ts` is `/api/status`, which answers `{ "online": 12 }`. Set it to `null` for none. If it is unset or fails, the
page shows a dash. Voyage-Client passes it on from Voyage-Server's `/api/public/status`, so it works as served from Voyage-Client; `npm run dev` proxies `/api` to it on port 3000.

The same status carries the server's EXP, Meso and Drop rates. The rates strip and the "EXP / Meso / Drop" row of the
server-info table show them; an entry in `content/home.ts` with `live: 'exp' | 'meso' | 'drop'` is filled from the
server, and its `value` is what shows until the server answers. Crafting isn't reported by the server, so its `value` is
the number that shows.

## Accounts

`accountUrl` in `site.config.ts` (`/api/account`) is where players sign in, make an ID and are told who they are. The
pages are `/login` and `/register`; Voyage-Client serves this site for both addresses and passes the account calls on to
Voyage-Server's `/api/public/account/*`. A signed-in player sees their last played character in the hero card. Set
`accountUrl` to `null` to switch accounts off. An ID is the game's own account (4-12 letters and numbers, a 6-12
character password, which is all the game's login screen takes).
