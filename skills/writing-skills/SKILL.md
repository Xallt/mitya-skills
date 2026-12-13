---
name: writing-skills
description: Use when creating, editing, or reviewing a skill (SKILL.md) before deployment
---

# Writing Skills

A skill earns its place only if the agent behaves differently with it, and every line is paid for on every load.

## Two kinds

- **Principle skills** (the default) convey the intent behind what Mitya wants, in a few lines. `grill-me` and `explain` are the model. Write one by **distilling**: find the reason he would give again on a different task, and write that reason precisely enough that only one reading fits. Several corrections usually share one reason; write it once, not a rule per correction. No values from a correction (durations, sizes, slide numbers, names) survive into the skill. No examples; if one is truly irreplaceable, put it behind a pointer.
- **Action skills** spell out specific steps, tools or settings he expects. They are as long as the steps need and no longer. If one grows past a short list, read `structure.md`.

Most skills are principle skills with a few action lines; lead with the principle.

## Every sentence

Ask: would the agent act differently without this sentence? If not, delete the whole sentence. Short skills fail this most easily: "be clear" and "keep it tasteful" are short and do nothing. A weak word (*be thorough*) is fixed with a stronger one (*relentless*), not with more text.

Each meaning lives in one place. A **leading word** (a concept the model already knows, like *red*, *tracer bullet*, *lesson*) can replace a paragraph; name the skill by it.

## Description

Triggers only, one per distinct branch, in the user's vocabulary. Never summarize the workflow: the agent follows the summary instead of reading the skill. Model-invoked skills cost context on every turn; if only Mitya invokes it, set `disable-model-invocation: true` and write a one-line human summary.

## Personal skills (mitya-skills)

They live in `~/.agents/mitya-skills/skills/`, each with an entry in the README reference list. **Before writing or editing one, propose a numbered list of the points you'll add or change, and wait for his confirmation.** His notes are input to that list, not approval of it. Commit and push to `main`.

## Test

1. **Baseline:** give a subagent a realistic task without the skill (or with the old version) and record what it does.
2. Write the skill against what you saw, not against hypothetical cases.
3. **Re-run** the same task with the skill. It should now behave as intended; if not, fix the skill, not the task.

Discipline skills that must survive pressure need the full cycle in `testing-skills-with-subagents.md`. Finish one skill's test before starting the next.
