#!/usr/bin/env bash
# One-time setup, run from the repo root: ./deploy/setup.sh
# Makes .env, the client's settings (pointing its relay at the game server's container) and the folders the
# containers write to. It never overwrites a file that exists.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  cp .env.example .env
  echo "Made .env: set VOYAGE_ADMIN_PASSWORD (and DOMAIN for HTTPS) in it."
fi

mkdir -p conf/client data/db data/client-cache

if [ ! -f conf/client/client.conf ]; then
  sed -E 's|^Relay\.Servers *=.*|Relay.Servers = "voyage=voyage-server"|; s|^Server\.AssetsDir *=.*|Server.AssetsDir = "../voyage-assets"|' \
    Voyage-Client/conf/client.conf.dist > conf/client/client.conf
  echo "Made conf/client/client.conf (relay -> voyage-server)."
fi

# The homepage: build Voyage-Web in a throwaway Node container (no Node needed on this machine). The client serves
# its dist folder at "/". Delete Voyage-Web/dist and run this again to rebuild it.
if [ ! -f Voyage-Web/dist/index.html ]; then
  echo "Building the homepage (Voyage-Web)..."
  docker run --rm -v "$PWD/Voyage-Web:/w" -w /w node:22-slim sh -c "npm ci && npm run build"
fi

# The client runs as uid 1000 and writes its settings and cache.
if [ "$(id -u)" = 0 ]; then
  chown -R 1000:1000 conf/client data/client-cache
else
  chown -R 1000:1000 conf/client data/client-cache 2>/dev/null || sudo chown -R 1000:1000 conf/client data/client-cache
fi

assets=$(grep -E '^VOYAGE_ASSETS=' .env | cut -d= -f2-)
[ -d "${assets:-./voyage-assets-classic}" ] || echo "Note: the assets folder (${assets:-./voyage-assets-classic}) does not exist yet: put the extractor's output there."
echo "Done. Next: docker compose up -d --build"
