import { site } from '@/config/site.config'
import heroScreenshot from '@/assets/hero-screenshot.jpg'
import type { Feature, GameplayEntry, InfoRow, NavEntry, RateEntry, Step } from './types'

const { name, links } = site

/** The words of the homepage, in the order the page shows them. Change the copy here; no component holds any. */

export const navigation: NavEntry[] = [
  { kind: 'link', label: 'Features', href: '/#features' },
  { kind: 'link', label: 'Gameplay', href: '/#gameplay' },
  {
    kind: 'menu',
    label: 'Database',
    items: [
      { label: 'Mobs', href: '/mobs' },
      { label: 'Items', href: '/items' },
    ],
  },
  { kind: 'link', label: 'Highscores', href: '/highscores' },
  { kind: 'link', label: 'Server info', href: '/#info' },
  { kind: 'link', label: 'How to start', href: '/#start' },
]

export const footerNavigation = [
  { label: 'Rules', href: links.rules },
  { label: 'Updates', href: links.updates },
  { label: 'Highscores', href: links.highscores },
  { label: 'Discord', href: links.discord },
  { label: 'Feedback', href: links.feedback },
]

export const disclaimer = `${name} is an unofficial, fan-made project. It is not affiliated with, endorsed by or sponsored by Nexon or the publishers of MapleStory.`

export const hero = {
  badge: 'Classic era · Browser client',
  title: 'Classic-era adventure, one tab away.',
  lede: `${name} is a community-run classic MapleStory server that lives in your browser. No download, no launcher, no patching. Make an ID, pick a class and you are hunting in a minute.`,
  note: 'Works on desktop and phone. Same ID everywhere.',
  screenshot: { src: heroScreenshot, alt: 'A level 70 Assassin hunting mushrooms in Henesys Hunting Ground I' },
}

/**
 * The hero for a player who is signed in, by where they are: back after a while, in the game right now, or with an ID
 * and no character yet. `{character}` and `{id}` are filled in with the player's own.
 */
export const welcomeBack: Record<'returning' | 'inGame' | 'newPlayer', { title: string; lede: string }> = {
  returning: {
    title: 'Welcome back, {character}.',
    lede: "{character} is right where you left them. The mushrooms haven't noticed you were gone.",
  },
  inGame: {
    title: "You're already in, {character}.",
    lede: '{character} is in the game right now, probably in another tab. Head back there, or log out first to play from here.',
  },
  newPlayer: {
    title: 'Welcome, {id}.',
    lede: 'Your ID is ready. Open the game, pick a class and name your first character: you will be hunting in about a minute.',
  },
}

export const rates: { heading: string; items: RateEntry[] } = {
  heading: 'Server rates',
  items: [
    { value: '—', unit: 'EXP', live: 'exp', blurb: 'Level fast enough for a work week.' },
    { value: '—', unit: 'Meso', live: 'meso', blurb: 'Coins keep up with the gear you chase.' },
    { value: '—', unit: 'Drop', live: 'drop', blurb: 'More loot per kill, same classic tables.' },
    { value: '1x', unit: 'Crafting', blurb: 'Original crafting odds, unchanged.' },
  ],
}

export const features: { eyebrow: string; title: string; items: Feature[] } = {
  eyebrow: 'Features',
  title: 'Everything you remember, minus the install.',
  items: [
    { title: 'One click to start', description: 'The client runs in the browser. No launcher, no patching, no waiting on a 4 GB download.' },
    { title: 'Desktop and phone', description: 'Keyboard on your desk, touch controls on the bus. One ID follows you across both.' },
    { title: 'Classic content', description: 'The maps, monsters and quests of the classic era, in the order you remember them.' },
    { title: 'Rates with a point', description: 'Boosted enough to respect your time, steady enough that levels still feel earned.' },
    { title: 'Built for parties', description: 'Party quests, boss runs and a party search that works, so nobody grinds alone.' },
    { title: 'Run by players', description: 'Seasonal events, community votes and a team that reads what you send them.' },
  ].map((feature) => ({ ...feature, art: { alt: 'Placeholder: feature icon' } })),
}

export const gameplay: { eyebrow: string; title: string; items: GameplayEntry[] } = {
  eyebrow: 'Gameplay',
  title: 'Hunt, craft, party up.',
  items: [
    {
      title: 'Hunt',
      description: 'Pick a map, pull a crowd, watch the numbers climb. Combat is the classic loop, tuned for a browser.',
      highlights: ['Classic maps and mobs', 'Skills and jobs as you remember them', '[Your highlight feature]'],
      picture: { alt: 'Placeholder: Hunt screenshot' },
    },
    {
      title: 'Craft',
      description: 'Gather drops, bring them to the workshop and turn a messy inventory into the gear you wanted.',
      highlights: ['Original recipes, 1x crafting odds', 'Trade with other players', '[Your highlight feature]'],
      picture: { alt: 'Placeholder: Craft screenshot' },
    },
    {
      title: 'Party up',
      description: 'Dungeons and bosses are better with friends. Find a party in seconds, then argue about loot afterwards.',
      highlights: ['Party quests and boss runs', 'In-game party search', '[Your highlight feature]'],
      picture: { alt: 'Placeholder: Party up screenshot' },
    },
  ],
}

export const serverInfo = {
  eyebrow: 'The server at a glance',
  title: 'Small, friendly and fast to join.',
  lede: `${name} is a classic-era server run by players, for players. You open a tab, sign in and play. Updates and events are posted where you can see them, and the rules fit on one page.`,
  rulesLabel: 'Read the rules',
  rows: [
    { term: 'Client', detail: 'Browser, desktop and mobile' },
    { term: 'Content', detail: 'Classic era' },
    { term: 'Version', detail: '[v00]', mono: true },
    { term: 'EXP / Meso / Drop', detail: '— / — / —', live: 'rates' },
    { term: 'Max level', detail: '[200]', mono: true },
    { term: 'Cash shop', detail: '[Your policy]' },
    { term: 'Launched', detail: '[date]', mono: true },
    { term: 'Community', detail: '[Discord invite]' },
  ] satisfies InfoRow[],
}

export const howToStart: { eyebrow: string; title: string; steps: Step[]; closing: string } = {
  eyebrow: 'How to start',
  title: 'Three steps, about a minute.',
  steps: [
    { title: 'Make an ID', description: 'Pick a name and a password. That is the whole sign-up.' },
    { title: 'Pick a class', description: 'Choose your first character. You can add more later.' },
    { title: 'Press play', description: 'The client loads in the tab and you are in town.' },
  ],
  closing: 'Your tab is ready when you are.',
}
