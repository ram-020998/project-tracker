# Review 57-02 — base genesis `017349c7`, playwright-appian `38f87fd` (branch `spike/57-02`), project-tracker `5298c32` (genesis-review, 2026-12-02)

What this change does: 57-02 is the D25 gate. It adds three throw-away probe scripts to genesis (`scripts/probes/phase57_{session.py,probe.mjs,analyse.py}`), a spike reader, toolbar and attach helper on the playwright-appian branch `spike/57-02` (`src/` untouched), and 11 evidence files plus the As built in project-tracker. Together they report a live QA probe of the D4 fingerprint, the D16 toolbar and the D11 take-over. The As built claims PASS with seven fingerprint rules (R1–R7), a take-over method and three recipe changes to 57-04 for the user to confirm. Everything is uncommitted. I reviewed the working tree against the bases above, and all three bases resolve.

## Checklist

`genesis-ctx check` ran for genesis (3 files, areas browser-testing, release-ci, security) and playwright-appian (4 spike files, no area). The ADR and lesson lists below are the union of both.

### ADRs
- [N/A] ADR-011 — no agent node; probe scripts only.
- [N/A] ADR-019 — no library or `CORE_MAJOR` change.
- [OK] ADR-021 — no MCP write, deploy or data node. The probe used no MCP at all. Its UI changes were limited to an empty Create submit, which validation stopped (reads stay on `start-process`, `p2.create-validation-error`), and cancelled dialogs.
- [N/A] ADR-026 — no server or bind change.
- [N/A] ADR-028 — no endpoint.
- [OK] ADR-029 — no agent tool trust is involved. The sessions come from `ApwtFactory.for_recording` (`phase57_session.py:58-63`), which is the product's apwt path.
- [N/A] ADR-031, ADR-032, ADR-033, ADR-034, ADR-045 — no chat, credits or skills.
- [N/A] ADR-046 — no shipping change.
- [N/A] ADR-047, ADR-087 — no schedule.
- [N/A] ADR-049, ADR-061, ADR-062, ADR-063, ADR-065 — no IA, board or collaboration change.
- [OK] ADR-068 — no design object touched. The probe has no MCP client. Its only KB access is `sqlite3 …?mode=ro` (`phase57_analyse.py:104-110`).
- [N/A] ADR-069, ADR-094 — no workflow skill.
- [N/A] ADR-074 — no KB sync. The KB is only read.
- [N/A] ADR-076 — no spec lock.
- [OK] ADR-077 — run without `--trust-all-tools`. I used no bulk docs.
- [N/A] ADR-078 — no Test Design change.
- [N/A] ADR-080 — no package or version change.
- [OK] ADR-081 — no committed test code was written to the app workspace. The generated replay spec went to `output/p57`, which `.gitignore:6` (`output/`) ignores. See m6 for the leftovers.
- [OK] ADR-082 — QA only: the site comes from `factory.site_url(app)` (`phase57_session.py:66`), the test users from `TestSettingsService`, and every off-host main-frame navigation is aborted (`phase57_probe.mjs` `pin()`). Every apwt session `state.json` under `.apwt/browsers/*` has `allowHosts` length 1. No design object, deployment or MCP write.
- [OK] ADR-083 — credentials go only to `apwt open --login` (inside `ApwtClient.open_session`) and the replay subprocess's env (`phase57_session.py:282-285`, `del password, env` in `finally`). The Node probe gets `minimal_env` plus `P57_*` paths (`:247-251`) and signs in from a saved login. I scanned the raw folder and `output/p57` myself: 0 hits.
- [N/A] ADR-084 — no Verification lane.
- [N/A] ADR-085 — no report serving.
- [N/A] ADR-086 — no Kiro start.
- [N/A] ADR-089 — no escalation.
- [N/A] ADR-091 — no system item.

### Lessons
- [N/A] L-017, L-045, L-113, L-116 — no chat or Kiro trust.
- [N/A] L-025, L-027 — no ruff pin change. The pinned ruff is green (Gates).
- [N/A] L-030, L-056, L-057, L-098, L-099, L-112, L-119 — no release, pin, tag or CI change.
- [N/A] L-044 — no ACP use.
- [N/A] L-051, L-061, L-081, L-087, L-091, L-092, L-096, L-103, L-115, L-130 — not touched by probe scripts.
- [OK] L-088 — the scan has a positive corpus: `scan --self-test` plants raw, JSON, zip, base64-zip-in-HTML and upper-cased-username forms, and a clean control must stay clean. I ran it: `"self_test": "pass"`, `clean.txt: false`, the rest `true`.
- [OK] L-089 — reads and gates were run one per message by me. Nothing was committed, so there is no bundle check.
- [N/A] L-090 — no table layout.
- [OK] L-094 — no product consumer changed. The proposed 57-04 changes are listed in the As built §5.6, but see m4 (one more change is not flagged for confirmation).
- [OK] L-100 — no CI-variable API call.
- [OK] L-101 — `npx --no-install apwt generate` (`phase57_probe.mjs` `replaySpec`). playwright and playwright-appian are loaded with `createRequire(WS/package.json)`, and the replay uses `node_modules/.bin/playwright`.
- [OK] L-104 — every Node probe runs through `run_bounded(… pid_dir=PROBE/.pids, markers=…)` and the product `reap()`, which matches full command lines (`phase57_session.py:252-266`). `.pids` is empty now, and `ps -ww` shows no probe browser or CDP port left.
- [OK] L-105 — the scan covers raw, JSON, `\u`-JSON, XML/HTML, zips and base64 zips (`_forms`, `_hits`), and the replay output is scrubbed with `scrub_dir`. I ran the scan over the evidence, the probe scripts and the spike: 42 files, 0 hits. Over the raw folder and `output/p57`: 71 files, 0 hits. `needle_forms.password = 1` looks short for two users, but both users share one password (I printed counts only: 2 users, 2 passwords, 1 distinct), so both are covered. Gap: n3.
- [OK] L-107 — the `finally` blocks reap in `cmd_run` and `cmd_replay`. Each mode closes its browser in `finally`. The SIGKILLed-wrapper case is handled by the next `reap` (As built §5.5).
- [OK] L-109 — one reader (the spike) is mirrored in the analysis (`phase57_analyse.py:47-90`) for offline numbers. That is acceptable for a spike. The R3 rule itself has two readers, see m4.
- [VIOLATION] L-110 — P5's "PASS with R4" is not shown by what ran (M1).
- [OK] L-111 — the As built names what was not probed and gives a manual toolbar check (§5.2).
- [OK] L-117 — the probe uses the product's own shapes (`ApwtFactory`, `TestSettingsService`, `ApwtClient`, the 51-07 `state-save` recipe, `minimal_env`, `run_bounded`, `scrub_dir`, the installed 0.3.1 `Recorder`), the product `Recorder` for P6/T1, and a negative control P8 that must fail (15/15 wrong-screen reads and 4/4 logout reads say "not here", `summary.json p8_live`). One positive control is a self-comparison (m3).
- [OK] L-125 — the KB is read through a read-only URI, not a file copy. No server check.
- [OK] L-128 — no product path. Probe-only path joins from CLI args are noted as n7.
- [OK] L-129 — the evidence holds design signals only. I listed every non-hash string in all 10 JSON files by key: URL design stubs, dialog titles, section and heading labels, view stubs, `AS_GSS_Evaluation_RECORD`, screen and route names, and timestamps. There is no host, user name, person name or record title. The one README hit for `password|username` is prose. Hash strength: m7.
- [OK] L-131 — the KB is opened `mode=ro`.

### Gates
- [OK] `cd genesis && .venv/bin/ruff check scripts/probes/` — "All checks passed!" (exit 0).
- [OK] `node --check` on `phase57_probe.mjs`, `spike/57-02/{fingerprint,toolbar,attach-recorder}.mjs` — all pass.
- [OK] `phase57_session.py scan --self-test` — pass. `scan <evidence> scripts/probes <spike>` — 0 hits, exit 0.
- [N/A] `genesis pytest`, `ruff check genesis`, web lint/typecheck/test/build — no product code changed, and the probe files are not `test_*`, so pytest does not collect them.
- [N/A] `playwright-appian npm run lint && typecheck && test`, `npm run build` — `src/` is untouched and the spike stays off `main`.
- [N/A] `genesis-workflows validate_library` / pytest — repo not touched.

## Answers to the four focus questions

1. **Scrub.** Clean (L-105, L-129 OK above). Two minor items: unsalted short hashes (m7), and QA page residue outside git that the As built does not mention (m6).
2. **Method.** Sound. The probe ran on QA only, with program-opened and pinned sessions and the product's own shapes. Credentials reached only the two sanctioned subprocesses. Process groups were recorded and reaped. Application data was not changed (with the Not checked caveat below). P8 is a real negative control.
3. **Numbers vs verdict.** P1, P3, P4, P6, P7 and P8 match the JSON. P5 is overstated (M1). P2 and the P8 text misquote their evidence (m1, m2). **Nothing breaks D4, D5, D11's Record from here or D16, so the phase does not go back to genesis-spec.** P5's plain failure is a recipe defect inside D4's "read only after `waitForAppian` settles". The P7 product-`Recorder` FAIL is resolved by 57-04 §4's own fallback.
4. **Rules and classification.** R1, R2, R5, R6 and R7 follow from the evidence (R2's data-title branch is honestly marked untested). R4 follows by reasoning, not by measurement (M1). R3 follows, but it states two different match rules (m4). The take-over method follows from T1/T2 but leaves the route artifact unspecified (m5). The three findings flagged for confirmation are correctly classed as 57-04 recipe changes, not decision changes: D4 keeps "after settle", D16 keeps shadow-DOM isolation, and D11/D23 keep "Record from here". The R3 record-type landmark is a fourth 57-04 change of the same kind and should be flagged too (m4).

## Findings

### Blockers
None.

### Majors
- M1 **P5 "PASS with R4" is not shown by what ran** (`57-02-live-probe.md` §5.1 item 1 and the P5 row; `phase57_probe.mjs` `readBoth`; `summary.json p5_settle`). What: the As built says plain `waitForAppian` failed 1 in 10 and that with R4 "there were 0 differing reads in 90". Problem: in the same A2 arrivals, the plain read also differed 0 of 90 (`a2:* plain_waitForAppian_differing: 0` on all 9 screen-routes). B had 0 of 27 as well. The one failure (session A, `dlg-update-details` record 1 attempt 2, `settle_ms` 159 against about 600 on the other 9, from `reads-a.json`) never recurred under any method. R4's retry path never fired (`stable_reads_max: 2` everywhere). `readBoth` also takes the stable read third, after an immediate and a plain read on the same arrival, so the stable read was never the first read after an action. The data shows that R4 is no worse than plain. It does not show that R4 catches the race. By reasoning, R4 tolerates a first server call that starts up to about 300 ms plus one quiet window after the click. That limit is not measured or written down. Fix (smallest, no decision change):
  1. Relabel P5 as "plain FAIL (1 of 207 plain arrivals). R4 adopted by reasoning. Its retry never fired on QA." Say that this does not break D4.
  2. Add to 57-04 §5 a deterministic fixture test: a click handler delays its first `/suite/` call by 250 ms and then opens a dialog. The plain read must miss the dialog and `readStable` must see it. A second fixture uses a delay above the gap plus the quiet window and pins R4's documented limit.
  3. Add a live P5 repeat to 57-04's acceptance on *Update Details*: 30 or more arrivals with `readStable` as the only read, interleaved with plain-only arrivals.

  As an alternative to item 3 now, a short live re-check of that same repeat would close P5 before 57-04 starts. It is not required if items 1 and 2 are accepted. If skipped: 57-04 builds its settle recipe on an unmeasured fix. Session A's rate (1 false "not here" in about 200 arrivals) would surface as flaky checkpoints in the regression walk (D8).

### Minors
- m1 **The P2 row misquotes its evidence** (§5.2 P2). The row says every screen reads identically "in every session (officer ×3 logins, specialist)" with `per_record_identical` all true. That holds only in `summary-stable.json` (A2, C). In `summary.json` (A, A2, B, C), `dlg-update-details` record 1 is `false` and `distinct_required_only: 2`, because of the M1 race. Fix: name the sessions the claim covers, or cite the one exception and point to M1.
- m2 **The P8 row says *Update Details* vs *Update Name* is separated by the overlay. The evidence says `place`** (`summary.json p8_live`: every `dlg-update-details → dlg-update-name` row has `why: "place"`, in all 4 sessions). The dialogs sit on different views (`summary` vs `_0C_hug`). No live negative control has the overlay as its deciding signal. Overlay separation is shown only by the P3 offline matrix (stored `eval-summary` vs read `dlg-update-details`: 0 false matches in the stable sessions, 1 in session A from the M1 race). Fix: correct the text, and add a "host view stored, same view with its dialog open" pair to 57-04's negative corpus.
- m3 **One P8 positive control compares a read with itself** (`phase57_probe.mjs` P8: `const A2 = first(a, 2) || A`). `start-create-evaluation` has no record 2, so its "positive" rows (`record: null` in `p8_live`) match the stored fingerprint against the same read it was taken from. Fix: say so in the As built, and in 57-04 use the other route (`from-evaluations`) as that screen's positive control.
- m4 **R3 states two match rules for one landmark, and this change is not flagged for confirmation** (§5.3 R3; `fingerprint.mjs landmarkPresent 'viewtabs'` is overlap, `phase57_analyse.py kb_types_for` is subset). The apwt rule is "share at least one generated stub other than `summary`". The Genesis rule is "the KB record type whose views include every observed tab". The two can disagree. Example: a second record type that also has a view whose stub collides with one of this type's stubs passes the overlap rule and fails the subset rule. The evidence supports the subset rule completely: 150 of 150 evaluation reads resolve, and the vendor tabs are not a subset of the evaluation stubs. Fix: make R3 one rule. Genesis writes the KB record type's full stub set into the screen's stored fingerprint, and the match is "every observed tab stub is in the stored set". Then apwt needs no KB. Add this as D-57-02-4 (confirm). It changes 57-04 §1's `Fingerprint` shape: on site URLs there is no `place.recordType` (the record segment is a single opaque id), and `landmarks` gains a view-stub kind. This is a rule change, not a D4 change. D4's "structure landmarks, required only on a clash" still holds.
- m5 **The take-over method leaves the route artifact unspecified** (§5.3 "Take-over method"). T2 proved capture on a page driven by in-process code (`driveToDialog`, label-only API) and signed in from a saved login. The method says the recorder "runs the route spec". Today a generated spec is a Playwright Test file whose `beforeEach` signs in with credentials (D-114). The recorder cannot run that file on its own page, and it must not hold the credentials. Fix: one sentence in §5.3 stating that the route is an importable function `(page) => Promise<void>` that 57-08 emits (label-only, no login, the page already signed in from the saved login). Name 57-08 as the producer. If skipped: 57-04 meets this at build time.
- m6 **QA page residue outside git is not mentioned** (§5.5). `~/Genesis/runs/probe-57-02/apwt-out/p57x/` holds an exploratory apwt session from 19:55: `actions.jsonl`, 37 snapshots and `screenshots/0001-failed.png` of a QA page. The app workspace `output/p57/` still holds the generated spec, `report.json` and `test-results/`. My scan found 0 credential hits in both, and both are outside git (and `.gitignore`d). But §5.5 says the saved logins were deleted and does not mention these files or the exploratory session. Fix: delete both folders, or list them in §5.5 with the exploratory session.
- m7 **The hashes are unsalted 40-bit prefixes plus a length** (`phase57_analyse.py:40`, `h()`). A short hashed text such as `h:e9af9cdec8/6` (an `eval-summary` varying text) can be confirmed by a dictionary of likely values, such as names or statuses. The evidence is going into git permanently (L-129). Fix: use an HMAC with a random per-analysis key that is discarded after the run. Equality inside the evidence still works.

### Nits
- n1 R1: "Replace every segment after `record`, …" should read "the one segment after". The examples keep `/view/_n_87YA`, and `placeOf` replaces one segment.
- n2 R2 says `[role=dialog][aria-modal=true]`, but the spike also takes `role=alertdialog` (`fingerprint.mjs` dialogs selector). Pick one in R2.
- n3 `scan` silently skips a file argument, because `Path.rglob("*")` on a file yields nothing. I passed `57-02-live-probe.md` and it added 0 files. Fix: scan the path itself when it is a file.
- n4 §5.4: the "*(see §5.7)*" commit pointers point at the lesson candidates. Nothing is committed yet.
- n5 Spike `matches()` ignores `stableError`, although R4 says *unsettled* is never "here". 57-04 must implement and test it.
- n6 `pin()` calls `r.frame()`, which throws for service-worker requests. This is probe only and did not trigger on QA.
- n7 `state --name` and `replay --label` join a CLI string into a path (L-128). Probe only, operator input.

## Not checked
- I did not re-run the live probe. Only the evidence JSON was read. I did not open `~/Genesis/runs/probe-57-02/raw`.
- That no QA application data changed. There is no audit view. I inferred it from the reads staying on the start form after the empty Create, and from the dialogs being cancelled. Both traces show a `submit` entry inside *Update Details* on Cancel, and the replay ran it again.
- A human using the headed toolbar after typing into an Appian field (blur and commit), and the macOS Option+Shift+M `e.code` path. This is the As built's own manual check, still open.
- R2's data-bearing dialog title branch, nested modals, a related action opened as a page, a `/tasks/` URL, a second application, and start-process id stability across a redeploy. None of these exist on QA or were in scope (As built §5.2).

## Verdict: NEEDS_CHANGES

The gate's substance holds: no FAIL or PARTIAL breaks D4, D5, D11 or D16, so there is no hand-back to genesis-spec. The pending fixes are all text or 57-04 test requirements:
- **M1:** relabel P5 honestly and add R4's deterministic fixture test plus a live P5 repeat to 57-04 §5 and its acceptance (or run that repeat now).
- **m1 and m2:** correct the P2 and P8 rows.
- **m4:** make R3 one rule and add it as D-57-02-4 (confirm).
- **m5:** name the route artifact.

The user still has to confirm D-57-02-1..3 (and 4).

On re-review, I expect SHIP once M1, m1, m2, m4 and m5 are in the As built and 57-04 §5. m3, m6 and m7 should be fixed, but they do not block the gate.

---

## Re-review (genesis-review, 2026-12-02)

The bases are the same and all changes are still uncommitted. genesis `017349c7` has 3 untracked `scripts/probes/phase57_*`. playwright-appian is on `spike/57-02` at `38f87fd` with only `spike/` untracked. project-tracker `5298c32` has the As built modified, plus `evidence/` (12 files) and `reviews/` untracked.

### Gates (re-run by me)
- [OK] `.venv/bin/ruff check scripts/probes/` passes with "All checks passed!" (exit 0).
- [OK] `phase57_session.py scan --self-test` gives `"self_test": "pass"`. `clean.txt` is false and the other 5 planted forms are true.
- [OK] `scan <evidence/57-02> <57-02-live-probe.md> scripts/probes ../playwright-appian/spike` scanned 46 files with `hits: []` and exit 0. Its needle forms were password 1 and username 2, the same shared-password case as before. A scan of the As built alone now reports `files: 1` with 0 hits, which confirms the n3 fix.
- [OK] `node spike/57-02/settle-fixture.mjs` (with `PLAYWRIGHT_BROWSERS_PATH`) exits 0 and prints "FIXTURE: as expected". Plain reads saw the dialog at 0 and 100 ms and missed it at 250, 400 and 700 ms. The stable read saw it at 0 and 100 ms (2 reads) and at 250 and 400 ms (3 reads), and missed it at 700 ms (2 reads). These match §5.2 P5 and the R4 limit.
- [OK] Leftovers: `~/Genesis/runs/probe-57-02/` now holds only `.pids` (empty), `raw/` and `state/` (empty). `apwt-out`, `login-out` and `.apwt` are gone. No `p57` folder exists under `~/Genesis` or `~/.genesis`. `ps -ww` shows no probe, Playwright or remote-debugging process.

### Findings, fix by fix
- **M1: FIXED.** I checked three things:
  - **The relabel.** The P5 row now reads "Plain `waitForAppian`: FAIL. R4 adopted, PASS on what ran". I checked its denominator. The four `reads-*.json` files hold 323 error-free settled reads taken after an immediate read (118 + 118 + 55 + 32). `p5-d.json` adds 30 plain-first reads. So "1 of 353" is right, and `summary.json p5_settle` holds exactly one plain difference.
  - **The live re-check.** `p5mode` (`phase57_probe.mjs:541-578`) settles the summary, clicks *Update Details* and then takes ONE read, alternating `stable` and plain. This closes my point that the stable read was never the first read after the action. `p5-d.json` gives stable 30/30 and plain 30/30, with `stable_reads {"2": 30}`, 0 unsettled and 0 errors.
  - **The retry path.** The deterministic fixture exercises the retry, as run above. R4's limit is written in §5.3 R4, the fixture port and the live repeat are handed to 57-04 §5 (§5.6), and finding 1 says D4 stands.

  L-110 is now **OK**: every P5 claim names what ran. One point is not a defect: the fixture checks only `!at(250,'plain')`, not `!at(400,'plain')`, and the printed rows show that plain also misses at 400 ms.
- **m1: FIXED.** The P2 row names sessions A2 and C for `summary-stable.json` and cites the session A exception as the P5 race.
- **m2: FIXED.** The P8 row says *Update Details* vs *Update Name* is decided by place, that no live control turns on the overlay alone, and that the overlay's separation comes from the offline matrix. The "host view stored, same view with its dialog open" pair is in §5.6 for 57-04's negative corpus.
- **m3: FIXED.** P8 states that the Create form's live positive control compares a read with itself. §5.6 hands 57-04 the second route as that screen's positive control.
- **m4: FIXED.** There is now one rule in both readers. The spike's `landmarkPresent` `viewstubs` case (`fingerprint.mjs:212-218`) checks that every observed tab is in the stored set. The analysis does the same in `present` (`phase57_analyse.py`: `mine <= set(...)`), and `landmarks` stores the KB type's full stub set when exactly one type resolves. I checked the regenerated evidence:
  - `summary-stable.json` has `p3_false_matches` [] and `positive_misses` [].
  - `summary.json` has one entry in each, both the session A M1 race.

  The rule is flagged as D-57-02-4 in §5.1 item 4 and §5.6, which also name the `Fingerprint` shape change. The As built says the live P8 controls ran the earlier "share one stub" variant. A new edge in the fallback is m8 below.
- **m5: FIXED.** §5.3 says the route is an importable `(page) => Promise<void>` with label-only calls and no login, produced by 57-08. It also says why a generated spec cannot be used (D-114). D-57-02-3 names it.
- **m6: FIXED.** `cmd_cleanup` (`phase57_session.py:318-332`) deletes fixed paths only and never takes a path from an argument. I confirmed the deletions above. §5.5 lists what was deleted and what stays (`raw/`, outside git), with `cleanup --raw`.
- **m7: FIXED.** `_KEY = os.urandom(32)` is made per analysis run and never written. `h()` is `hmac.new(_KEY, …, sha256)` truncated to 12 hex digits plus the length. Every hash in `summary-stable.json` is 12 hex digits. §5.5 and the evidence README say this.
- **Nits:**
  - n1 and n2 are fixed: R1 says "the one segment", and R2 names both roles, matching `fingerprint.mjs:35`.
  - n3 is fixed (`phase57_session.py:202`).
  - n4 is fixed: §5.4 says the hashes come in the final report.
  - n5 is fixed: `matches()` returns `unsettled` when `stableError` is set (`fingerprint.mjs:189`), and §5.6 hands the rule to 57-04.
  - n6 is fixed: `pin()` wraps `r.frame()` in try/catch (`phase57_probe.mjs:76-80`).
  - n7 is left as accepted. It is probe-only operator input.

### New finding
- m8 (minor, non-blocking) **R3's no-KB fallback misses records with conditional views** (§5.3 R3 last sentence; `phase57_analyse.py landmarks` `else t.split("|")`; spike `proposedLandmarks` stores the observed tabs).
  - What: without a unique KB record type, the stored set is the tabs observed on the recorded record.
  - Problem: P1 found that the evaluation type's tabs are conditional per record. Records 3 and card1 show `_30fhDw` and `_KJy-Pg`, and records 1 and 2 do not. A fingerprint stored from record 1 under the fallback would therefore say "not here" on record 3. This is a false failure, in the safe direction. It did not show on QA, because the vendor type's tabs never varied.
  - Fix: one sentence in R3 saying that the fallback can miss a record with more views than the recorded one, and that 57-04 should use the KB set whenever the type resolves. Optionally, 57-04 can also store the union of the tabs seen at recording.
  - If skipped: a record type outside the app's KB with conditional views gives flaky "not here" checkpoints in the regression walk.

### Not checked (unchanged unless stated)
- I did not run the live probe or the P5 re-check myself. I read `p5-d.json` and the `reads-*.json` counts only.
- I did not open the contents of `raw/`.
- No QA application data change was audited. The As built §5.5 still says this is inferred.
- The headed-toolbar manual check (blur and commit, macOS `e.code`) is still open.
- R2's data-title branch, related actions opened as a page, `/tasks/` URLs, a second app and opaque-id stability across a redeploy are still not on QA.
- The live P8 controls ran the earlier R3 variant. The final R3 is shown only by the offline matrix.

### Verdict: SHIP

No blockers or majors remain, and every gate I ran is green. Every first-round finding except n7 is fixed and evidenced. m8 is a one-sentence clarification for 57-04 and does not block the gate.

The user still has to confirm D-57-02-1..4 before 57-04 builds on them. The fixture-port, live-repeat and negative-corpus requirements in §5.6 also have to be carried into 57-04 §5, which this change does not edit.
