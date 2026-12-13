# Structuring action skills

Load when an action skill grows past a short list of steps, or misbehaves.

## Where content goes

A skill is **steps** and **reference**. Place each by how soon the agent needs it:

1. **In-skill step**: an ordered action ending on a **completion criterion** that is checkable and, where it matters, exhaustive ("every modified model accounted for", not "make a list").
2. **In-skill reference**: a rule or fact consulted on demand.
3. **External reference**: a linked file behind a **context pointer**, loaded only when it fires. The pointer's wording decides how reliably it fires.

Inline what every branch needs; push behind a pointer what only some branches reach. Co-locate a concept's definition, rules and caveats. Separate files for heavy reference (100+ lines) and scripts/templates.

Cross-reference other skills by name with an explicit marker (`**REQUIRED SUB-SKILL:** Use /test-driven-development`). Never `@file` links: they force-load.

## When to split

- **By invocation**: when a distinct leading word should trigger it independently, or another skill must reach it. Costs a new always-loaded description.
- **By sequence**: when steps ahead tempt the agent to rush the current one.

Same trigger, same leading word: one skill.

## Failure modes

| Mode | What it is | Cure |
|--|--|--|
| Premature completion | Step ends before done | Sharpen the completion criterion; split by sequence only if you see the rush |
| Duplication | Same meaning in 2+ places | Collapse to one source; a leading word often retires the restatement |
| Sediment | Stale layers kept because removing feels risky | Prune regularly for relevance |
| Sprawl | Too long though every line is live | Disclose behind pointers; split |
| No-op | A line the model obeys by default | Delete, or use a stronger leading word |

## Discipline skills

Skills that must hold under pressure (TDD, verification) forbid workarounds explicitly, carry a rationalization table and a red-flags list built from baseline excuses, and put violation symptoms in the description. See `testing-skills-with-subagents.md` and `persuasion-principles.md`.

## Flowcharts

Only for non-obvious decisions or premature-stop loops; never for reference, linear steps or code. See `graphviz-conventions.dot`; render with `render-graphs.js`.
