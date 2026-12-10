# 57-19 evidence

Scanned for the QA test users' passwords and user names in every escaped form before the copy (L-105,
`scripts/probes/phase57_session.py scan`: 15 files, 0 hits). The QA host is written `https://<qa-host>` and the local
playwright-appian checkout `<playwright-appian>`. No state files, no tarball, no screenshot of QA.

## The QA probe (L-117, R4)

On GAM Test (QA) as the contracting officer, from a store copy of main on the proof server :8792, with the proof apwt
build from playwright-appian `4146d4a`. Nothing was saved on QA (the form was cancelled, the dialog closed).

| File | What |
|---|---|
| `pick.mjs` | drives the real recorder toolbar over CDP: *Mark state*, *Pick elements*, a click per element, *Done* |
| `picks.json` | what apwt recorded for each pick (the trace's `marks[].elements`) |
| `map.py` | runs Genesis's own table (`genesis.testexec.picked_checks`) over the picks |
| `checks.json`, `checks.ts` | the labelled checks Genesis wrote, as a screen file holds them |
| `probe.spec.ts`, `playwright.config.ts` | replays every check on a second arrival with other data, and its negative control |
| `results.json`, `pick-run2.log` | the replay results: 58 checks, 1 unexpected (below) |
| `harness-*.{mjs,py,ts,json}` | the same for the kinds the Evaluation app does not show, on apwt's harness pages |

The one unexpected result: *Mask Evaluators during Evaluation is No* failed in the negative arrival because that
arrival also switched the method to LPTA, and the field depends on the method. It is not a gap.

## The width probe (L-090, R1–R2)

`web-widths/`: `scripts/probes/phase57-product.mjs --only capture-review,capture-review-state,capture-review-text,
capture-review-action,library-review-rows` at 1280, 1440 and 1920 px, light and dark, with every `/api` call answered
in the browser from the recorded fixtures (no backend). `result.json` holds the measurements: no sideways scroll, no
overflow, no wrapped button or badge, no card overlap, no edge through a card, no edge label over a card, opening zoom
0.55, 0 page or console errors.
