# Lanternwood

A browser-playable MapleStory v83 private server: the game server, the web client, the homepage, a content editor
and the extractor that makes the game data. This monorepo started as a clean-slate copy of the Voyage projects;
it no longer tracks their upstream repositories.

```
Browser ──HTTPS/WebSocket──▶ Voyage-Client (web + relay) ──TCP 8484, 7575-7577──▶ Voyage-Server ─▶ MySQL
```

Players only ever reach the client. The relay talks to the game server over the internal Docker network, so the
game server's ports are never published.

## Layout

| Folder | What it is | Runs in production? |
|---|---|---|
| `Voyage-Server/` | Java 21 game server (a Cosmic fork) with its MySQL database and an admin page | Yes |
| `Voyage-Client/` | Node web client: serves the game, the homepage and the WebSocket relay | Yes |
| `Voyage-Web/` | The homepage (React/Vite). Its build is served by the client at `/` | Built into the client |
| `Voyage-Editor/` | Map, item, NPC and quest editor | No: run it locally |
| `Voyage-Wz-Extractor/` | Turns your own game files into the assets folder | No: run it locally |
| `deploy/` | `setup.sh`, `sync-assets.sh` and the `Caddyfile` for HTTPS | |

Each folder keeps its own README with the details.

## Assets

The game data is not in this repo (about 3 GB). Make it with the extractor from your own game files, and put it in
`./voyage-assets-classic` (or set `VOYAGE_ASSETS` in `.env`). The server, the client and the editor all read the same folder.
It is not in git (about 1.3 million small files, and they come from your game files): send it to the VPS with
`./deploy/sync-assets.sh push` (set `SYNC_HOST` in `.env` first; add `--dry-run` to preview). `pull` fetches it back.

## Deploy on a VPS

You need Docker with Compose, about 2 vCPUs and 4 GB of RAM, and (for HTTPS) a domain whose A record points at
the machine.

```bash
git clone <this repo> lanternwood && cd lanternwood
./deploy/setup.sh                 # makes .env and conf/client/client.conf, builds the homepage
nano .env                         # set VOYAGE_ADMIN_PASSWORD, and DOMAIN for HTTPS
./deploy/sync-assets.sh push        # from your PC: sends the assets to the VPS (SYNC_HOST in .env)
docker compose --profile https up -d --build
docker compose logs -f
```

Without a domain, leave out `--profile https`: the client listens on `127.0.0.1:3000` only, so reach it through
an SSH tunnel (`ssh -L 3000:localhost:3000 user@host`) or put your own proxy in front.

Then open `https://<DOMAIN>/` and log in as **`admin`** with `VOYAGE_ADMIN_PASSWORD`. Anyone else makes an account
by logging in with a name that has none.

**Firewall:** open 22, 80 and 443 only. Nothing else is published; the admin page (8585) is on `127.0.0.1`, so
use `ssh -L 8585:localhost:8585 user@host` to reach it.

### Everyday commands

```bash
npm run up                              # after a change to the code or the homepage: rebuilds the homepage, then the containers
npm run up:https                        # the same, with Caddy for HTTPS
npm run build:web                       # only the homepage (the client serves Voyage-Web/dist, so a refresh shows it)
docker compose restart voyage-server    # after a change to Voyage-Server/config.yaml or scripts/
docker compose up -d --build            # after a change to code
docker compose logs -f voyage-server
docker compose down                     # stops it; the database stays in ./data/db
```

### Backups

The database is in `./data/db`. A dump is safer than copying live files:

```bash
docker exec lanternwood-server mysqldump -uroot voyage | gzip > backup-$(date +%F).sql.gz
```

Run it from cron and copy the result off the machine.

## Run it on your own PC

The same steps work with Docker Desktop: `./deploy/setup.sh` in Git Bash or WSL, then `docker compose up -d --build`
and open `http://localhost:3000/`.

## Known gaps

- This compose setup has not been run end to end yet. The first thing to check is that channel changes work: the
  server sends its address to the client (`HOST` in `Voyage-Server/config.yaml`), and the relay is expected to
  route that through the internal network.
- Voyage-Server's database runs inside its container with an empty root password. That is safe only because
  its port is never published: do not add `3306` to `ports`.
- The admin page is plain HTTP. Keep it on `127.0.0.1`.

## Behind a Caddy or nginx that is already on the machine

If ports 80/443 are taken, skip the `https` profile. Set `CLIENT_PORT` in `.env` to a free port (say 3100), then
proxy a domain to it, e.g. in `/etc/caddy/Caddyfile`:

```
play.example.com {
	header X-Robots-Tag "noindex, nofollow, noarchive"
	reverse_proxy 127.0.0.1:3100
}
```

Check it with `sudo caddy validate --config /etc/caddy/Caddyfile`, then `sudo systemctl reload caddy`.

## Keeping it private

The Caddyfile sends `X-Robots-Tag: noindex` and serves a `robots.txt` that disallows everything, so well-behaved search
engines will not list the site. That is a request, not a lock: anyone with the address can still open it, and the
domain name is public anyway (certificates are logged in public Certificate Transparency logs). To restrict who can
open it, either skip the https profile and use an SSH tunnel, or add `basic_auth` or an `@blocked not remote_ip ...`
rule to `deploy/Caddyfile`.

## Licenses

Each project keeps its own `LICENSE` file. Check them before you make this repo public.
