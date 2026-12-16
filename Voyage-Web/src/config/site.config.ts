import type { SiteConfig } from './types'

/**
 * The one file to edit to rename the site, point it at the game, or switch the live counter on. The words of each
 * section are in ../content.
 */
export const site: SiteConfig = {
  name: 'Lanternwood',
  title: 'Lanternwood: classic-era adventure in your browser',
  description: 'A community-run classic MapleStory server that lives in your browser. No download, no launcher, no patching.',
  links: {
    play: '/play/',
    register: '/register',
    rules: '#',
    updates: '#',
    highscores: '/highscores',
    discord: '#',
    feedback: '#',
  },
  statusUrl: '/api/status',
  accountUrl: '/api/account',
  avatarUrl: '/play/Avatar.js',
  // the Henesys backdrop of the game's cash shop preview
  characterStageUrl: '/play/assets/UI/_Canvas/CashShopUI.img/preview/layer_preview_back0.png',
  mobsUrl: '/api/mobs',
  itemsUrl: '/api/items',
  rankingsUrl: '/api/rankings',
}
