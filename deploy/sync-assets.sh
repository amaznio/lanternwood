#!/usr/bin/env bash
# Copies the game assets between this machine and your VPS with rsync. Run from anywhere:
#
#   ./deploy/sync-assets.sh push --dry-run     # show what would be sent to the VPS
#   ./deploy/sync-assets.sh push               # send the assets folder to the VPS
#   ./deploy/sync-assets.sh pull               # fetch it from the VPS (e.g. after the Editor published there)
#
# Options:  --dry-run   change nothing, only list what would be copied
#           --delete    also remove files on the destination that the source does not have (asks first)
#           --wz-input  sync wz-input/ as well (the raw game files: only needed to run the extractor there)
#
# Settings come from .env (see .env.example):
#   SYNC_HOST      user@host of the VPS (required)
#   SYNC_PATH      where the repo is on the VPS (default: lanternwood, relative to the login folder)
#   VOYAGE_ASSETS  the assets folder, as a path inside the repo, e.g. ./voyage-assets-classic
#
# Safe to stop and run again: rsync carries on where it left off and only sends what changed.
set -euo pipefail
cd "$(dirname "$0")/.."

usage() { sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'; exit "${1:-1}"; }

direction=${1:-}
case "$direction" in push|pull) shift ;; -h|--help) usage 0 ;; *) usage 1 ;; esac

dry="" delete="" wz=""
for arg in "$@"; do
  case "$arg" in
    --dry-run) dry="--dry-run" ;;
    --delete)  delete="--delete" ;;
    --wz-input) wz=1 ;;
    -h|--help) usage 0 ;;
    *) echo "Unknown option: $arg" >&2; usage 1 ;;
  esac
done

[ -f .env ] || { echo "No .env here: run ./deploy/setup.sh first." >&2; exit 1; }
get() { grep -E "^$1=" .env | head -1 | cut -d= -f2- | tr -d '\r' || true; }

host=$(get SYNC_HOST)
path=$(get SYNC_PATH); path=${path:-lanternwood}
assets=$(get VOYAGE_ASSETS); assets=${assets:-./voyage-assets-classic}

[ -n "$host" ] || { echo "Set SYNC_HOST (user@host) in .env." >&2; exit 1; }
case "$assets" in
  /*|[A-Za-z]:*) echo "VOYAGE_ASSETS is an absolute path ($assets). Sync works with a folder inside the repo, e.g. ./voyage-assets-classic." >&2; exit 1 ;;
esac
assets=${assets#./}; assets=${assets%/}

folders=("$assets")
[ -n "$wz" ] && folders+=("wz-input")

if [ -n "$delete" ] && [ -z "$dry" ]; then
  echo "--delete removes files on the $( [ "$direction" = push ] && echo "VPS" || echo "local" ) side that the other side does not have."
  read -r -p "Type yes to continue: " answer
  [ "$answer" = yes ] || { echo "Cancelled."; exit 1; }
fi

for folder in "${folders[@]}"; do
  [ "$direction" = push ] && [ ! -d "$folder" ] && { echo "Local folder not found: $folder" >&2; exit 1; }
  echo
  echo "==> $direction $folder  ($host:$path/$folder)${dry:+  [dry run]}"
  if [ "$direction" = push ]; then
    ssh "$host" "mkdir -p '$path/$folder'"
    rsync -ah --partial --info=progress2,stats2 $dry $delete "$folder/" "$host:$path/$folder/"
  else
    mkdir -p "$folder"
    rsync -ah --partial --info=progress2,stats2 $dry $delete "$host:$path/$folder/" "$folder/"
  fi
done
echo
echo "Done."
