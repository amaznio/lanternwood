/** A link as the site lists it: its words and where it goes. */
export interface LinkItem {
  label: string
  href: string
}

/** Everything about the site that is the owner's to set: the brand, where things are, and what is switched on. */
export interface SiteConfig {
  /** The server's name, used in the header, the footer and the page's copy. */
  name: string
  /** The page's <title> and its description for search engines and link previews. */
  title: string
  description: string
  links: {
    /** The game client. */
    play: string
    /** Where a new player makes an ID (this site's own page). */
    register: string
    rules: string
    updates: string
    highscores: string
    discord: string
    feedback: string
  }
  /**
   * Where the online count comes from: an address that answers `{ "online": number }`. Without one the page shows a
   * dash where the count goes.
   */
  statusUrl: string | null
  /**
   * Where players' accounts are: the address that signs in, makes IDs and says who is signed in (`/me`, `/login`,
   * `/register`, `/logout` under it). Without one nobody can sign in.
   */
  accountUrl: string | null
  /**
   * The game's character drawing (a module Voyage-Client serves), used to show a signed-in player their character.
   * Without one the character card has no picture.
   */
  avatarUrl: string | null
  /**
   * The picture the signed-in character stands in front of (pixel art: it is drawn crisp and its ground sits at the
   * bottom). Without one the stage is plain grey.
   */
  characterStageUrl: string | null
  /**
   * Where the monster database is: the address that lists the monsters (`/`), and gives a monster's drops (`/drops`),
   * its picture (`/image`) and an item's icon (`/icon`). Without one the Database's monster page has nothing to show.
   */
  mobsUrl: string | null
  /**
   * Where the item database is: the address that lists the items (`/`), gives one item's facts (`/info`) and its icon
   * (`/icon`). Without one the Database's item pages have nothing to show.
   */
  itemsUrl: string | null
  /** Where the high scores come from: the address that lists the characters, best first. Without one the page has nothing to show. */
  rankingsUrl: string | null
}
