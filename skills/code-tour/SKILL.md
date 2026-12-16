---
name: code-tour
description: Use when the user asks for a code tour or CodeTour walkthrough of a PR, branch, or code area.
---

# Code Tour

Explain code through `.tours/*.tour` files instead of inline comments: keep source files untouched and give the reader fine-grained, toggleable walkthroughs of exact blocks of lines.

## Worktree & cleanliness

- Put the tour in a git worktree under `<repo>/.worktrees/<name>` (reuse if already checked out there; otherwise `git -C <repo> worktree add .worktrees/<name> <ref>`, adding `--detach` if `<ref>` is already checked out elsewhere) so the main checkout stays untouched.
- Write only `.tours/*.tour` JSON files inside that worktree. Never modify source files, `.gitignore`, or `.git/info/exclude`, and never commit `.tours/` unless asked.

## Structure

- Walk **top-down**: start with entry points, data contracts/outputs, and orchestration, then descend into lower-level modules and algorithms. Never list files alphabetically or in raw diff order.
- For large PRs or subsystems, split into a `nextTour`-chained series (~8–15 steps per tour, one layer per tour; `nextTour` must match the next tour's exact `title`).
- First step of every tour must anchor to a real `file` or `directory` (a content-only first step renders blank in CodeTour). End each tour with a brief content-only closing step.
- Set `"ref"` to the branch or commit on PR tours; omit `"ref"` (or use regex `"pattern"` anchors) for branch-agnostic tours.

## Writing steps

- Anchor code steps to logical groups of lines using both `selection` (`start`/`end` 1-based line & column, trimmed to non-blank code lines) and `line: end.line`. Read every target file first; never guess paths or line numbers.
- Write for an engineer who already knows the language and codebase: explain the mechanism, coordinate/data contracts, design tradeoffs, and non-obvious gotchas in 2–5 scannable lines. Skip syntax narration and obvious variable restatements.
- Schema reference: `references/codetour-schema.json`.

## Validate & hand off

- Run `python3 <skill-dir>/scripts/validate_tour.py <tour-file> --repo-root <worktree>` on every `.tour` file and fix all errors. Spot-check the actual start/end line text of every `selection`.
- End your reply with the exact command to open the worktree in Cursor: `cursor <abs-worktree-path>` (mention `cursor --install-extension vsls-contrib.codetour` only if `~/.cursor/extensions` has no `*codetour*`).

Adapted from [github/awesome-copilot `code-tour`](https://github.com/github/awesome-copilot/blob/main/skills/code-tour/SKILL.md).
