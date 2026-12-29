---
name: results-page
description: Use automatically whenever reporting experiment, evaluation, or analysis results, building an example inspector or visual comparison, or when asked to show something in HTML.
---

# Results page

The user opens your report cold. Their bottleneck is building an accurate mental model and checking the evidence themselves — not receiving more numbers. A page works when they can follow *why*, *how*, and *where the numbers come from* in small logical steps, adjust undecided parameters live, and zoom into real examples without friction.

## Page vs. chat

- The complete report and example inspection live in a separate HTML page. Keep the chat message short: verdict, key takeaway, and the link — no tables or full breakdowns in chat.
- Use inline `html_render` only for a standalone final-result visual, never as a substitute for the full page.

## Structure & progressive disclosure

- **Separate tabs for distinct jobs.** Never dump everything onto one scrolling wall. Split distinct modes into top-level tabs (e.g. Overview, Stats & Parameters, Examples, Method & Sources) so each view has one job and low visual noise.
- **Build context in small logical steps.** Open with the bottom-line answer in the user's terms, then step through *why*, *how* the method or metric works from first principles (defining every term and symbol on first use), and *where* the data came from before presenting metrics.
- **Pair theory with real examples.** Put concrete cases (successes, failures, borderlines) right beside each core explanation or headline claim so intuition can be checked against real data immediately.
- **Avoid large numeric tables in the main view.** Prefer distributions, small-multiple charts, and filtered summaries; tuck raw or dense tables behind explicit drill-downs (`<details>` or a secondary tab).

## Controls & provenance

- **Make core undecided parameters live.** Expose thresholds, tolerances, cohorts, filters, and splits as top-bar controls that recompute KPIs and charts instantaneously in the browser from embedded per-item data. Controls must drive the main stats and charts, not only a bottom table.
- **Every stat and chart shows its source.** Without cluttering the layout (e.g. compact caption plus a click/hover source popover), make inspectable: dataset/split, `n`, filters or date window, exact metric formula, ground-truth definition and weak spot, and the code/script (`file:line`) that produced it.

## Visual inspection

- **Every image zooms and pans freely.** Wheel or pinch zooms anchored at the cursor, drag pans, double-click or a Reset button fits back to view, and side-by-side panels sync pan and zoom. Canned zoom presets alone are not enough.
- **Vector overlays, never baked pixels.** Draw overlays (edges, boxes, quads, matches, points) live on SVG or canvas at screen resolution — never baked into images or raster PNG masks. Provide a plain-language legend, working per-layer toggles, and hold-`h` to hide overlays.
- **Focus first.** Isolate the focal item or comparison by default instead of dumping every layer at once. Surface exact per-element metrics on hover/click, and link into the user's real tools (reviewer UI, 3D viewer, etc.) where available.

## Performance, polish & verification

- **Load fast.** Never inline large raw full-resolution images as base64; downscale for fast browsing or serve assets on demand over HTTP, reserving full resolution for explicit sub-pixel inspection.
- **Utilitarian UI.** Keep visual chrome clean and quiet — no decorative clutter, gradients, or nested cards.
- **Verify before handoff.** Check the built page (console errors, image loading, every layer toggle actually hiding its layer, live parameter controls updating KPIs and charts) before sending the link.

## Hosting & remote SSH tunneling

- **Local machine:** serve via a local HTTP server bound to `127.0.0.1` on a free port (or a standalone HTML file when small and offline portability is asked for).
- **Remote SSH instance (e.g. `research-3`):**
  1. Host persistently bound to `127.0.0.1` on a free port (`systemd-run --user --unit=<name> --working-directory=<dir> -p Restart=on-failure python3 -m http.server <port> --bind 127.0.0.1` — never `nohup`/`&`, which dies when the session ends).
  2. Check `t3_environment_links` for the user's linked local machine and delegate opening the SSH tunnel automatically (e.g. `ssh -fN -o ExitOnForwardFailure=yes -L <local_port>:127.0.0.1:<remote_port> <host>` using a free local port). Fall back to giving the `ssh` command only if no local environment is reachable.
- **Never auto-open URLs** in the browser — give the ready-to-click `http://localhost:<port>/` link directly.
