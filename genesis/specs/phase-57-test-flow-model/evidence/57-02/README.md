# 57-02 evidence: live probe on QA (2026-12-02)

Written by `genesis/scripts/probes/phase57_analyse.py` from the raw probe reads (kept outside git in
`~/Genesis/runs/probe-57-02/raw`). **Signals only.** A text is written raw only when it is a design signal (a URL
design stub, a dialog label, a view-tab stub, a section, tab or current-navigation label, the first heading of a start
form, the open dialog's title) and it reads the same on every record of that screen. Every other text is
`h:<hmac[:12]>/<length>`: HMAC-SHA256 with a random key made for one analysis run and never stored, so hashes compare
equal inside this folder only and a short text cannot be confirmed with a dictionary. Per-instance URL ids appear only as hashes, and record titles never appear. No host name,
user name or screenshot is included. `phase57_session.py scan` found 0 hits for every written form of the test users'
passwords and usernames over this folder, the probe scripts and the spike folder (its self-test plants each form and
detects every one).

Subject: the Evaluation application (`_a-0000e5bc-…_930416`) on the QA environment. Saved logins of the app's test
users, made by the recording recipe (51-07 §4). No credential reached the probe processes.

| File | What |
|---|---|
| `reads-a.json` | Session A, contracting officer: 119 reads with the plain `waitForAppian` settle only (the first run). It holds the one dialog read that settled before the dialog opened (P5 finding). |
| `reads-a2.json` | Session A2, a fresh officer login: 119 reads with immediate, plain and **stable** settles; P5 ran 10× per screen. |
| `reads-b.json` | Session B, a second fresh officer login: 56 reads, plain settle (it started before the stable settle existed). |
| `reads-c.json` | Session C, the contracting specialist: 38 reads, stable settle. 5 arrivals are not possible for this role (no tasks, no Active Evaluations cards). These are recorded as errors, not as fingerprint results. |
| `summary.json` | P1–P5 and P8 over all sessions. |
| `summary-stable.json` | The same over the stable-settle sessions only (A2, C): the verdict's numbers. |
| `toolbar-a.json` | P6 run 1. The naive toolbar used a `style` attribute and a `<style>` in the shadow root. Appian's CSP blocked both and logged 7 console errors. The button and Enter marks also failed, because a closed root hides its nodes from `composedPath()`. The Node-side replay had no credentials (a harness error, fixed by `phase57_session.py replay`). |
| `toolbar-t1.json` | P6 run 2 (the CSP-safe toolbar): 7 actions and 3 marks (button, shortcut, Enter). The trace has no toolbar event. The fingerprint is identical with and without the toolbar. There were 0 console errors with and without it, and the generated spec replayed green without the toolbar. |
| `p5-d.json` | The P5 re-check (review M1) with a fourth fresh officer login: 60 arrivals at *Update Details*, one read right after the click, alternating plain `waitForAppian` and the stable settle. 30/30 each saw the dialog. The deterministic counterpart, with no QA, is `playwright-appian` `spike/57-02/settle-fixture.mjs`. |
| `takeover-a.json`, `takeover-t1.json` | P7. T1: the product `Recorder` over CDP opens a new context at the driven URL and loses the open dialog. T2: the spike attach on the driven page records from the reached state. |

Screens (13 kinds): site page (bare URL and nav link), Evaluations page (record list), Vendors page (second list),
evaluation summary (grid, URL and My Workspace card routes), a second record view (Factors), a third view (Record
Actions), the related actions *Update Details*, *Update Name* and *Continue Setup* (a wizard), all in a dialog, the
start form *Create Evaluation* (two routes), its validation-error state, a task form (*Set up Approach*, from My
Tasks), and a vendor summary (a second record type). The login page after a forced logout was also read.
