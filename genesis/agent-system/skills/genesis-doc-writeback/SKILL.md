---
name: genesis-doc-writeback
description: Use when writing a finished Genesis phase's knowledge back into its one home — the documentation standard (routing table), genesis-ctx add adr|lesson, the state overwrite, and the L0 budgets. For the genesis-docs agent.
---

# Documentation write-back (the Genesis documentation standard)

One home per fact. Move a finished phase's knowledge into those homes, keep the always-loaded layer small, and leave
`{{GENESIS_HOME}}/bin/genesis-ctx lint` green. Full spec: `{{TRACKER}}/specs/phase-47-agent-context-system/47-08-documentation-standard.md`.

## Routing table — one home per fact
| Fact | Single home | Also | Never |
|---|---|---|---|
| New ADR | `reference/decision-log.md` section (via `{{GENESIS_HOME}}/bin/genesis-ctx add adr`) | a `tags/adr.toml` entry (areas + one-line `rule`) | a new `bible/04` bullet |
| ADR amended | the amending ADR's section says "Amends ADR-0NN: …"; both tag entries get `amends`/`amended_by` | review the amended ADR's `rule` | editing the old ADR's text (except its Status line) |
| New lesson | a marked bullet at the end of `bible/06` §7 (via `{{GENESIS_HOME}}/bin/genesis-ctx add lesson`), bold lead = the rule | `tags/lesson.toml` areas | lessons inside progress docs only |
| New/moved module | a `bible/03` `# ── Phase NN — … ──` block (or edit the base-map entry) | `tags/codemap.toml` | — |
| Current versions / tests / DB version / what works | `context/state/current.md` (**overwrite**) | — | appending history to it |
| What happened in a phase | `progress/phase-NN-<slug>.md` | one `context/changelog.md` line; ≤ 5 lines in `tracker.md` §6 | long tracker entries; banners |
| Phase status | the umbrella Status line | one README phase-table row | the onboarding index |
| Backlog / what's next | `specs/backlog/*.md` | one line in `bible/08` "what's next" | shipped-phase blocks in `bible/08` |
| Process / working-agreement change | `bible/07` | — | — |
| Procedure change (release/review/…) | the matching skill in `agent-system/skills/` + `update.sh` | — | — |
| CI pipeline ids / commit hashes | the release sub-spec's As-run + the progress doc | — | L0, state, digests |
| How a module is built and why, for human readers | its `{{REPOS}}/genesis/docs/architecture/modules/<module>.md`; the numbered `docs/architecture/0N-*.md` when a container, outside system, constraint or key idea changed | the module row in `docs/architecture/06-building-blocks.md` | release-varying numbers (test counts, DB version) beyond the **Describes** header; pasted ADR or lesson text (explain it and cite the id); a copy in project-tracker |

## Write-back, in order (no bulk reading)
Run every `{{GENESIS_HOME}}/bin/genesis-ctx …` command **unpiped** — no `| grep`, `| head`, `> file` or other pipe — and
read files with the built-in `read`/`grep` tools, never a shell `cat`/`grep` pipe. The shell allow list is tight
(47-06) and shell writes are gated by `shell-guard.sh`, so a piped or redirected helper will be refused or dropped; an
unpiped command's full output comes straight back to you (47-09 fix m8). Run each `genesis-ctx add|index` call alone,
one per tool call: they write the same files and each assigns the next id; a verifying read goes in its own later call
(L-089, hit in the Phase 49 write-back).
1. **Gather:** the umbrella; each sub-spec's **As built**/**As run**; `specs/<phase>/reviews/*`;
   `git log <prev-tag>..<new-tag> --oneline` per changed repo; `{{GENESIS_HOME}}/bin/genesis-ctx status`.
2. **ADRs:** each proposed ADR → **Accepted** (Status line) in the decision-log; new ones via `{{GENESIS_HOME}}/bin/genesis-ctx add adr`;
   amendment links in the tags; review affected one-liners.
3. **Lessons:** each "Lesson candidate" in the As-built → keep (`{{GENESIS_HOME}}/bin/genesis-ctx add lesson`), merge into an existing lesson
   (append a sentence, refresh its fingerprint with `{{GENESIS_HOME}}/bin/genesis-ctx index --reviewed L-0NN`), or drop (say why in `progress/`).
4. **Code map:** "Code-map changes" → a `bible/03` block + a `tags/codemap.toml` entry.
5. **State:** overwrite `context/state/current.md` (versions, DB version, test counts, what works, active phase).
   **Hub site (ADR-092):** if the release changed `genesis/web/src/**`, read the newest entry's **Genesis baseline** in
   `{{REPOS}}/genesis-hub-site/docs/genesis-sync-log.md` and add the known open item "Hub site port pending: genesis
   `<baseline>..<tag>`" (drop it once the log reaches the tag). You never write that repo; `genesis-appian-dev` ports.
6. **History:** write `progress/phase-NN-<slug>.md` (from the As-builts, cited); one `changelog.md` line
   (`2026-10-25 — Phase 48 <title> — genesis v0.78.0 … — ADR-078`); a ≤ 5-line `tracker.md` §6 entry; the README row.
7. **Architecture docs** (`{{REPOS}}/genesis/docs/architecture/`, the only copy): map the release's
   changed paths to modules with the code column of `docs/architecture/06-building-blocks.md`. For each changed module,
   update its `modules/<module>.md` from the As-builts and the code (read the code at the new tag); add a document
   and a `06` row for a new module. Update a numbered overview document only when what it describes changed. Set the
   **Describes** header to the new tag and **Last reviewed** to today on every document you reviewed, changed or not.
   List modules whose document is still "planned" in the progress doc. Commit in the genesis repo with
   `git -C {{REPOS}}/genesis add docs/architecture`, then (its own call)
   `git -C {{REPOS}}/genesis commit -m "docs(architecture): <tag> review" -- docs/architecture`: the pathspec keeps
   anyone else's staged work out. Never push genesis; it ships with the next release.
8. **Skills:** if a procedure changed, edit the skill in `agent-system/skills/` and tell the operator to run `update.sh`.
9. **Verify:** `{{GENESIS_HOME}}/bin/genesis-ctx index && {{GENESIS_HOME}}/bin/genesis-ctx lint` green; print the L0 budget. Commit project-tracker locally; ask before pushing. The architecture docs commit (step 7) stays local in genesis.

## `{{GENESIS_HOME}}/bin/genesis-ctx add` formats (verified 2026-10-20, 47-08 §5)
- `{{GENESIS_HOME}}/bin/genesis-ctx add adr --id ADR-0NN --title "…" --phase NN --areas a,b --rule "…" [--status accepted|proposed] [--amends ADR-0MM …] [--body-file F]`
  → appends `## ADR-0NN — <title> (Phase NN) — **Accepted**` + `- **Status:** **Accepted** — <date>.` and, without
  a body file, scaffolds **Context**, **Decision** (= the rule), **Alternatives rejected**, **Consequences** (with
  "Amends ADR-0MM: …" for each `--amends`) — fill every `_(to write)_`. With `--body-file`, the file holds those four
  bullets in that order; the command warns if it does not say "Amends ADR-0MM: …". Writes the tag entry (title incl.
  the phase), adds the new id to each amended ADR's `amended_by`, then runs `index`.
- `{{GENESIS_HOME}}/bin/genesis-ctx add lesson --areas a,b --rule "<rule sentence>" --phase NN [--body-file F]`
  → appends `- <!-- L-0NN --> **<rule> (Phase NN).** <body>` at the end of `bible/06` §7 (next free id; body lines
  indented 3), the `tags/lesson.toml` entry (`phase = "NN"`), then `index`. The bold lead incl. the phase is the
  digest one-liner: ≤ 220 chars.
- Accepting a proposed ADR is an **edit**, not an `add`: change its heading + Status line to **Accepted**, set
  `status = "accepted"` in `tags/adr.toml`, then `{{GENESIS_HOME}}/bin/genesis-ctx index --reviewed ADR-0NN`.
- Never hand-write `<!-- L-NNN -->` markers or `context/_generated/*`; read any rule's full text with
  `{{GENESIS_HOME}}/bin/genesis-ctx adr|lesson <id>` **unpiped** (the bulk-read guard blocks whole-file reads of the big docs).

## Budgets (enforced by lint)
L0 ≤ 30K tokens (raised from 24K on 2026-12-17 as ADRs/lessons accumulated) · `state/current.md` ≤ 6.4K · each ADR `rule` and lesson rule ≤ 220 chars · a tracker §6 entry ≤ 5 lines
(the token estimate is ≈ chars ÷ 2.5, calibrated to the real tokenizer — 47-09 fix M3a).
When L0 nears its budget, **propose** (never silently apply) a compression: merge a superseded ADR's line into its
successor's, or group lessons by area in the digest.
