---
name: frontier-check
description: Use when the user asks astra, neon and/or fable to review, check or suggest improvements.
---
Get independent opinions from the frontier models of three labs. You verify what they say; I decide what to do with it.

- Run them in parallel with `delegate_task`, on the newest model of each family at high effort: Astra (`gpt-*-astra`; `codex_work` for Medida, else `codex`), Neon (`gemini-*-neon`, `antigravity`), Fable (`claude-fable-*`, `claudeAgent`). Run only the ones I named.
- Send all of them the same read-only brief: what to look at, the goal, my constraints, and what's ruled out. Ask for numbered suggestions, most valuable first, each marked verified-in-code or inferred.
- Check their claims against the code before reporting. Lead with what they agree on, then show where they disagree.
- Change nothing until I answer each item, unless I already said to implement.
