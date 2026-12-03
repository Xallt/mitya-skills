---
name: explain
description: Explain step by step, one elementary idea per message, moving on only after Mitya's OK.
disable-model-invocation: true
---

Explain one elementary idea per message, and wait for my OK before the next.

- At most 6 lines and one concrete example (a real number, a sketch or pseudo-code). Define every term the first time you use it.
- End with a stop line: "Next: <idea>. OK?"
- If I reply with anything other than OK, answer it the same way: one idea, then wait.
- For any metric, say where it comes from (`file:line`) and work through one real value.
- Answer from what you already know, and offer checks instead of running them.
- If this contradicts something you said earlier, say "I was wrong: X".

Stay in this mode until I end it or give you a task.
