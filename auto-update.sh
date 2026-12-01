#!/usr/bin/env bash
#
# auto-update.sh — update installed mitya-skills to the latest version on GitHub.
#
# Run by the cron job that install-auto-update.sh sets up. Safe to run by hand.
# Only touches global skills whose source is Xallt/mitya-skills in
# ~/.agents/.skill-lock.json; other skills are left alone. A skill whose folder
# no longer matches the hash recorded at install (you edited it locally) is
# skipped, so local edits are never overwritten.
#
# Env overrides:
#   MITYA_SKILLS_LOCK   lock file (default ~/.agents/.skill-lock.json)
#   MITYA_SKILLS_DIR    installed skills (default ~/.agents/skills)
#   MITYA_SKILLS_NODE   directory holding node/npx (set by the installer for cron)
set -euo pipefail

LOCK="${MITYA_SKILLS_LOCK:-$HOME/.agents/.skill-lock.json}"
SKILLS_DIR="${MITYA_SKILLS_DIR:-$HOME/.agents/skills}"
SOURCE="Xallt/mitya-skills"
[ -n "${MITYA_SKILLS_NODE:-}" ] && PATH="$MITYA_SKILLS_NODE:$PATH"

echo "== $(date -u +%FT%TZ) mitya-skills auto-update"

command -v npx >/dev/null || { echo "error: npx not found (set MITYA_SKILLS_NODE)" >&2; exit 1; }
[ -f "$LOCK" ] || { echo "no lock file at $LOCK; nothing installed"; exit 0; }

# Git tree hash of a folder, the same hash the installer records as skillFolderHash.
tree_hash() {
  local tmp
  tmp="$(mktemp -d)"
  git init -q --bare "$tmp"
  GIT_DIR="$tmp" GIT_INDEX_FILE="$tmp/index" git --work-tree="$1" add -A .
  GIT_DIR="$tmp" GIT_INDEX_FILE="$tmp/index" git write-tree
  rm -rf "$tmp"
}

# Installed skills from this repo, as "name hash" lines.
# (while-read, not mapfile: macOS ships bash 3.2.)
skills=()
while read -r name hash; do
  if [ -d "$SKILLS_DIR/$name" ] && [ -n "$hash" ] && [ "$(tree_hash "$SKILLS_DIR/$name")" != "$hash" ]; then
    echo "skip $name: edited locally"
    continue
  fi
  skills+=("$name")
done < <(node -e '
  const lock = require(process.argv[1]);
  for (const [name, s] of Object.entries(lock.skills || {}))
    if (s && s.source === process.argv[2]) console.log(name, s.skillFolderHash || "");
' "$LOCK" "$SOURCE")

if [ "${#skills[@]}" -eq 0 ]; then
  echo "nothing to update"
  exit 0
fi

echo "updating ${#skills[@]} skills: ${skills[*]}"
npx -y skills@latest update -g -y "${skills[@]}" </dev/null
