#!/usr/bin/env bash
#
# install-auto-update.sh — add a cron job that keeps installed mitya-skills up to date.
#
#   ./install-auto-update.sh              # install (hourly by default)
#   SCHEDULE='0 9 * * *' ./install-auto-update.sh   # custom cron schedule
#   ./install-auto-update.sh --remove     # remove the cron job
#
# Idempotent: re-running replaces the existing entry instead of adding another.
# auto-update.sh is copied to ~/.agents/bin, so the job keeps working if this
# checkout is moved or deleted. Logs go to ~/.agents/mitya-skills-update.log.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_UPDATER="$SCRIPT_DIR/auto-update.sh"
UPDATER="${MITYA_SKILLS_UPDATER:-$HOME/.agents/bin/mitya-skills-auto-update.sh}"
LOG="${MITYA_SKILLS_LOG:-$HOME/.agents/mitya-skills-update.log}"
SCHEDULE="${SCHEDULE:-17 * * * *}"
TAG="# mitya-skills auto-update"

command -v crontab >/dev/null || { echo "error: crontab not found" >&2; exit 1; }

current="$(crontab -l 2>/dev/null | grep -vF "$TAG" || true)"

if [ "${1:-}" = "--remove" ]; then
  printf '%s\n' "$current" | crontab -
  rm -f "$UPDATER"
  echo "removed mitya-skills auto-update cron job"
  exit 0
fi

mkdir -p "$(dirname "$UPDATER")"
install -m 755 "$SOURCE_UPDATER" "$UPDATER"

# cron runs with a minimal PATH; remember where node/npx live (nvm, homebrew, ...).
npx_path="$(command -v npx || true)"
[ -n "$npx_path" ] || { echo "error: npx not found; install Node.js first" >&2; exit 1; }
node_dir="$(dirname "$npx_path")"

mkdir -p "$(dirname "$LOG")"
line="$SCHEDULE MITYA_SKILLS_NODE='$node_dir' '$UPDATER' >>'$LOG' 2>&1 $TAG"

{ [ -z "$current" ] || printf '%s\n' "$current"; printf '%s\n' "$line"; } | crontab -

echo "installed cron job: $SCHEDULE"
echo "  runs: $UPDATER"
echo "  log:  $LOG"
echo "remove with: $0 --remove"
