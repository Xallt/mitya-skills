---
name: llm-ui-smells
description: Review an interface for decorative clutter, misleading status, and generic copy.
disable-model-invocation: true
---

# LLM UI smells

Identify the person using the screen and their next task. For each suspect element, ask **what does this help them understand or do?** Keep details with a concrete answer, including technical details that affect a decision.

| Look for | Try this |
| --- | --- |
| Numbered captions above headings | Read the heading alone. Drop the caption if the section is still clear. |
| Implementation details in visible copy | Translate them into consequences for the person. An offline worker needs to know where an unsynced count is saved. |
| Status badges and animation | Trace the label to the state it represents. Remove invented telemetry. Use motion only while something is happening. |
| Gradients, glows, and ornamental motion | Try a solid accent on the primary action. Keep an effect when it guides attention or explains a transition. |
| Repeated or nested cards | Group related information with spacing and type. Give the main task more room than secondary details. |
| Decorative emoji and icons | Remove symbols that repeat their labels. Use consistent icons where they help someone recognize an action. |
| Slogans and redundant hints | Name the object or action directly. Read the control without its hint and keep any instruction needed to use it. |
| A fashionable replacement theme | Check whether the palette and type fit the work. On a stock sheet, test whether similar item codes are easy to distinguish. |

For each finding, point to the element, describe its effect on the task, and give the smallest useful change. Check that proposed replacements use data and behavior the interface actually has.

Adapted from [birep’s LLM UI Smells guide](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb).
