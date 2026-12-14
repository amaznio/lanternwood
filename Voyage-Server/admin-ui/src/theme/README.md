# Theme

The whole look of the site is these two files, both exported by the Lanternwood – Graphite Lime design system:

| File | What it holds | Where it comes from in the export |
|---|---|---|
| `tokens.css` | Brand colours (`--cloth`, `--paper`, `--play`...), spacing, type styles (`.h1`, `.label`...), and the `data-theme="light"` / `"dark"` scopes | `tokens.css` |
| `globals.css` | The shadcn variables and the Tailwind v4 mapping (`bg-card`, `text-muted-foreground`, `rounded-xl`...) | `theme/shadcn-globals.css` |

## Changing the theme

1. Re-export the design system.
2. Replace `tokens.css` and `globals.css` with the new files, as they are.
3. Run `npm run build`. TypeScript and Tailwind will tell you if a token the app uses has gone.

## Rules the components follow, so a new export just works

- Colours come only from semantic names (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`,
  `bg-play`, `text-stamp`, `border-border`, `border-input`). The one brand name used is `--ink`, for text on the lime Play button, as the design system specifies.
- A section's look is chosen by `<Surface theme="dark|light" level="base|raised">`, which sets `data-theme` and the
  matching background. A paper card on a dark page is `<Card theme="light">`.
- Type styles are the classes from `tokens.css` (`display`, `h1`..`h3`, `body`, `ui`, `button`, `label`, `caption`,
  `mrz`). Sizes are never written in a component.
- No `dark:` variants: the variables change with `data-theme`, so the classes never have to.
- Radius is `rounded-md` (controls, 8px), `rounded-sm` (tags) and `rounded-xl` (cards, 16px); cards are flat with a 1px border, and `shadow-card` is only for floating surfaces. Buttons, tabs and nav are sentence case; only eyebrows and table heads use `uppercase`.

## If a new export adds or renames a token

Only the semantic names above need to exist. If one is renamed, search for it (`grep -r "bg-play" src`) and change the
few components that use it: the list is short (Button, Stamp, Surface, OnlineIndicator, StepList).
