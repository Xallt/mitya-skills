---
name: paper-idea-extraction
description: Use when the owner brings a research paper, wants to decide what is worth reading, or gives feedback on which paper ideas were interesting.
---

# Paper idea extraction

Use the paper and version the reader named. An unversioned original title still refers to the original when a numbered sequel exists. Keep the first pass short enough to decide whether to go deeper.

- Lead with the technical difference from the closest prior method. Check the predecessor's own paper for what it already did. Assume familiarity with SLAM and feed-forward 3D reconstruction. Skip introductory analogies, imagined scenarios and speculative applications.
- Identify the specific change in representation, data flow, objective or algorithm. Show the relevant operation and link the authors' implementation when available. Point to the experiment that isolates the change, distinguish evidence from interpretation, and flag independently interesting contributions.
- Make the comparison visible. Use a figure from the paper or project when it shows the difference clearly, or draw a rendered Mermaid diagram for data flow. Use a compact equation when it exposes the changed operation more directly. Omit ASCII diagrams. Give one cue for where to look and link the primary sources.

- Spend detail where it changes the reader's mental model. For NeRF that meant the radiance field, differentiable rendering and positional encoding. For Gaussian splatting it was the representation that enables rasterization. For Transformers it was why query–key retrieval fits language. Layer dimensions, resolution, formulas and module inventories usually merit space only when they explain a result. Include compute or training cost when it exposes a bottleneck or distinguishes optimizations.
- Calibration from Beta Splatting: the visual made the main idea click, light decomposition deserved its own mention, and opacity handling during cloning needed a prior-work check.
- Ask at most one question at a time. Use explicit feedback about what clicked or felt obvious to refine this skill and the depth of subsequent readings. Scheduled weekly readings did not hold the owner's interest.
