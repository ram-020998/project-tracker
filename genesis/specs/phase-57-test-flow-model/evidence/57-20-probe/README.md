# 57-20 P6-m6: the extended product probe

`genesis/scripts/probes/phase57-product.mjs` (L-090), run from the 57-20 working tree with no Genesis backend: Vite from
`web/` on :5179, and every `/api` read answered in the browser from the recorded contract fixtures
(`web/src/test/fixtures`) and synthetic stub graphs. No fleet server, no :8790, no QA, no recorded values.

- `result.json`, `probe.log`: the final run, 122 entries (1280 / 1440 / 1920 px, light and dark), **all clean, 0 page
  or console errors, 0 unstubbed reads**.
- `web-widths/`: every capture-review case at every width and theme, and the six pages A12 had not measured at 1440 in
  both themes (scenario plan, case page, regression packs, Verification section, Schedules pack picker, execution
  page).
- `mutations/`: the probe itself proven by what it catches (L-110), each run on the working copy and restored by sha256:
  - p1: the graph opens at zoom 0.55 → both entries fail (zoom under 0.9; card text 6.6 px).
  - p2: the detail cards dimmed by `opacity-70` again → both fail (3.41:1 light, 3.70:1 dark).
  - p3: the shared Select list without its max width → both fail (1064 px).
  - p4: the Verification stats in eight columns from `lg` again → both fail (labels cut).
  - p5 (review m4): an `opacity-50` dim on a card's `<li>` (which has no background) → both fail. The opaque "Screen"
    badge inside it is now counted at opacity 0.50.

After review round 1 the probe was re-run whole (122 entries, all clean). The files here are that run.

On every capture-review case the probe measures the opening zoom (≥ 0.9), the graph's rendered card text (font size ×
zoom ≥ 12 px), the contrast of every text in the graph cards, the step list, the detail cards, the notes and the header
(the text colour composited over the backgrounds behind it with its ancestors' opacity, read through a canvas, WCAG 2
relative luminance, ≥ 4.5:1; disabled controls exempt), and an open link list (≤ 512 px, inside the window, over none
of its row's buttons). The "covers its row's buttons" check was not mutation-proven.

What the first run found and 57-20 fixed:
- 10 px flag and note badges on the graph and in the step list.
- Contrast under 4.5:1:
  - the tone colour on its own tint (warning 4.16:1, success 4.27:1, light);
  - a badge on a tinted row or flag box (2.2–3.7:1);
  - the opacity dim of the cards not selected (2.0–3.7:1);
  - `fg-subtle` keys on the selected card (3.81:1, dark).
- Disabled decision controls left on an applied capture (U7).
- The link options' "and N more" cut off by a long producer name.
- The scenario plan's fixture status wrapping.
- The Verification section's stat labels cut at 1280 / 1440 px.
