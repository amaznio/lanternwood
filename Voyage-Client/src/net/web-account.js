/**
 * Signing in to the game from the site's front page. A player signed in there has a cookie for it; the site hands out
 * a ticket (good for one login within a minute) that the game server takes as that ID's password, so the player isn't
 * asked for it again. Without a session (or without the site, as when this client is served on its own) it gives
 * nothing, and the login screen shows as usual.
 * @returns {Promise<{user: string, password: string, server: string} | null>}
 */
export async function webLogin(server) {
  try {
    // (an absolute address: the page's <base> is the game's folder, and the site's calls are at the root)
    const r = await fetch('/api/account/ticket', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', credentials: 'same-origin' });
    if (!r.ok) return null;
    const { name, ticket } = await r.json();
    return typeof name === 'string' && typeof ticket === 'string' ? { user: name, password: ticket, server } : null;
  } catch {
    return null;
  }
}
