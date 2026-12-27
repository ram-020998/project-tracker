# 08. Proof, Judge and Complete

Sources: `.kiro/steering/bucket-status-and-proof.md` (Proof), `product.md` (vocabulary, not built),
`bucket-pane.md` (Proof), `app/plugins/ootb/page/work/steering/judge.md`; code
`app/plugins/ootb/bucket-action/prove/manifest.json` and `instructions/perform-request-proof.md`,
`bucket-action/review/instructions/perform-bucket-review.md`,
`bucket-action/demo-this/instructions/perform-demo-proof.md`,
`bucket-action/complete/instructions/complete-bucket.md`,
"Types of proof" in `app/plugins/ootb/agent/worker/instructions/decision-desk.md`.

## The one-sentence version

A sub-agent proves each bucket with the smallest convincing assets in two layers (point-in-time pictures
and clips, and longevity backed by a revert check on tests from the same MR), stored as three markdown
documents plus S3 files; a person judges it through an ordinary plan decision, and their Complete click is
the yes, after which the session closes every driving item in its own system, confirms each, and marks the
bucket Completed; no yes is recorded anywhere beyond the plan answer.

## Why it matters

`product.md`: proof by asset is "the reason the product exists". An agent can write code but cannot make a
person believe it. Proof is **the smallest asset that makes a person certain** ("a 15-second clip of the
changed flow, not a full run"). "Human attention is the scarce resource."

## The flow in the shipped plan

```
Build (dd-worker) ──► Review (sub-agent, read-only) ─┐
                 └──► Prove  (sub-agent)   ──► Judge the proof (decision, owner) ─┴─► Confirm ready to complete (decision)
                                                   │  Request changes → Build              │
                                                   │  Ask for more proof → Prove           ▼
                                                   └  Show me the demo → Demo This    Complete click → session closes each
                                                                                       source item → bucket_complete
```

## The proof model

Every piece of proof has two layers.

**Content type**: what it is made of.

| Content type | Example | How it goes in |
|---|---|---|
| Picture | a full-page desktop screenshot | uploaded with `proof_upload` (kind `screenshot`), which appends `![name](url)` to the proof |
| Video | a clip of the changed flow, 15 seconds or less | the same, kind `video` |
| Text | one or two sentences; a table for a lot of data | written in the document |
| Runnable command | shell commands that reproduce the state | a fenced code block; the page draws a Copy button |

**Proof type**: what it says about time.

- **Point-in-time**: the change worked when captured (the changed screen, a clip, a green pipeline, an
  approved review, commands that reproduce the state at a pinned commit). It goes stale.
- **Longevity**: the change is tested in code **in this same MR**: tests added or changed with it fail if
  it is undone. A test that already existed, or one in a later MR, does not count. The **revert check**:
  undo only that commit's source code and keep its tests, and they must fail; put the source back and they
  pass. "It says the next person who breaks this will be told." The longevity document also holds the test
  evidence as links: coverage reports (true-coverage, unit coverage), test results with trace click-throughs,
  clips of the tests running.

**Every driving item that changes code is proven with both types.** When one cannot be given (a docs-only
change, a change with no tests), the proof says so in a line. "A missing layer is a finding, never silence."

### Where proof is stored

Three markdown documents on the bucket, up to `buckets.PROOF_MAX` (20,000) each. The model has no field
for content or proof type:

| Document | Holds | Shown on Judge |
|---|---|---|
| `proof` | point-in-time: short text plus embedded pictures and clips | yes, "Point-in-time proof" |
| `longevity` | the revert check in a sentence ("Reverting the source fails 3 of the 5 new tests; restored, all 5 pass"), then links to each test at the pushed commit, coverage, Playwright tab links | yes, "Longevity proof", beside it |
| `reproduce` | one fenced shell block per item, written for a **session** to run as written, including the revert check | **never drawn**; non-empty marks the bucket **Demoable** and shows **Demo This** |

**Proof files** (`attrs.page-work.assets`):

- Uploaded only by the `proof_upload` tool (`id`, `path`, `scope`, optional `kind`) calling
  `POST /api/proof-add`. It takes an image or video from the scratch folder only, up to `MAX_BYTES` (50 MB),
  and checks the bytes.
- Stored in S3 at `proof/buckets/bucket-<id>/<filename>`, with an entry `{name, kind, key, size, at, by,
  verdict}`. Only the key is kept; readers use the proxy `/api/proof-file?key=`.
- **In the same write, the upload appends the file to `proof`** (`buckets.append_to_proof`): `![name](url)`
  for an image or video, `[name](url)` otherwise, ` (did not pass)` after a failed one. Not twice for the
  same key. The proof markdown is the one place a file is shown; the list is a registry for `has_proof` and
  the widgets.
- `verdict` is `pass` or `fail`; the tool sends `pass`.
- At most `ASSETS_MAX` (300) per bucket. Nothing deletes a file.

**`has_proof`** is one server rule (`buckets.has_proof`): a point-in-time or longevity text, or any proof
file or link. **Reproduce commands alone are not proof.** The Complete button, Mobile Mode and the Home
widgets read the row's `has_proof`.

**Who writes it:** the page has no editor for proof, longevity, reproduce or review; a session writes them
through `bucket_update`, `proof_upload` and `update_review`. The docs state the gap: **the server does not
enforce this**; the `bucket-save` route accepts these fields from any caller.

## Prove

- **The button** (`bucket-action/prove`): label "Prove", busy "Proving…", placed in Mobile Mode cards, the
  Plan header and the Work card. `does.records`: to `in_progress`, not from Completed. It sends
  `request-proof` to the bucket's session ("I want proof that this bucket is done"), and that session starts
  a sub-agent with `perform-request-proof`.
- **The sub-agent** gets no chat. It gets the bucket's scope and id, the backend line, what the app recorded,
  the clone and ref, and a few lines from the session on what changed since the last proof.
- **What it does:**
  1. Read the bucket's proof state with `board_read(scope, bucket)`: members, description, the three
     documents, `proof_assets`. Prove only **driving** members.
  2. For each item whose proof is missing or weak, do the reversible part now: re-run the check, link the
     pipeline (a pipeline that ran for an MR is that MR's proof, linked, not added as a member), capture
     screenshots or clips, run the revert check, write the reproduce commands.
  3. Write the proof with `bucket_update(scope, id, proof=..., longevity=..., reproduce=...)`, one heading
     per item, after reading the current documents.
- **Pressing Prove again is a judgment call: regenerate or add.**
  - Proof that no longer shows the work (new commits, a changed screen, a fix after review) is
    **regenerated**: fresh pictures, a new revert check, reproduce commands pinned to the current commit; old
    assets dropped because they would mislead.
  - Proof that still holds is **kept**; proof for new work is **added**.
  - Nothing changed: say so and leave the documents alone. Never "already proven" when something changed.
- **How long the proof is** (the one place that says it):
  - most proofs are one or two sentences plus pictures or clips; the picture does the proving, the sentence
    says what to look at;
  - a lot of data is a table or a screenshot of it;
  - longevity is one or two sentences plus links to the tests (file and name at the pushed commit, plus the
    Playwright tab `/p/<project>/work/<bucket>/playwright?mergeRequest=<iid>&test=<test>` when true-coverage
    is enabled);
  - leave out the split of source and test files and how the check was run (that is in `reproduce`).
- **Headless screenshots and video:** the instructions carry a recipe: start the app, find the headless
  Chromium, one size and theme rule for every picture and clip, take the screenshot or video, stop the app,
  hand the asset over.
- Example shape:

  ````markdown
  proof:
  ## Export timeout (merge request !214)
  The export finishes in 4 s on the 10,000-row fixture.
  ![the finished export](<url from proof_upload>)

  longevity:
  ## Export timeout (merge request !214)
  Reverting the source fails 3 of the 5 new tests; restored, all 5 pass.
  - [`tests/test_export.py::test_timeout`](<link at 3f2a9c1>)

  reproduce:
  ## Export timeout (merge request !214)
  ```sh
  git worktree add ...
  ```
  ````

## Review

- **Button:** `bucket-action/review`, offered while the bucket is in progress; records no status. Its session
  starts a sub-agent with `perform-bucket-review`.
- **The sub-agent gets nothing but the scope, the bucket id, the clone and ref, and sometimes goals.** "You get
  nothing else on purpose: no chat, no memory, no account of how the work went." It changes nothing.
- **What it does:**
  1. Read the bucket in full, including the Review section of earlier reviews; do not repeat a fixed
     finding, say when one is still open.
  2. Read the work: for each driving member, the MR description and **whole diff** (with `glab`), its tests,
     the pipeline, the touched files at the given ref; for a ticket, its description and every comment
     (`acli`); open docs. A member that cannot be reached is said, never guessed.
  3. Judge it against what the bucket says it is for and any goals: the change not doing what it says or
     doing more; bugs, missed cases, unhandled failures; tests that would pass without the change or miss
     what changed; docs not updated; security problems at a trust boundary.
- Findings go to the bucket's **Review** section (Context tab).
- Review is an action, not a status. A team that wants review as a formal step puts it in a project skill or
  its plan. "Do not add a Reviewing status."

## The Judge tab

- **Where a person looks at the proof.** Address `/p/<project>/<page>/<bucket>/judge`. It never opens by
  itself on Prove or Complete; a bucket opens on Plan unless the address names a tab or a tab has a badge.
- **Header bar:** Review, Reopen, Complete, Resume, Abandon (each when its condition holds).
- **Above the tab:** the plan items that live on `judge` (Review, Prove, Judge the proof, or any item naming
  `tab: judge`), drawn as plan rows.
- **Body, top to bottom:**
  - **CI:** every pipeline of the bucket's items, drawn whole (polled only while Judge is open).
  - **Point-in-time proof** and **Longevity proof**, side by side (stacked when narrow), each its markdown.
  - **Demoable** with **Demo This**, when reproduce commands exist.
- **No ask box and no answer row of its own.** What a person wants to say about the proof is their answer to
  the plan's **Judge the proof** decision, which has the options and an always-open Custom response box.
- **Judge the proof is an ordinary decision** for an owner, type `judge`, with four options: Confirm proof,
  Request changes, Ask for more proof, Show me the demo. The app reads none of the words. The conductor acts
  on the answer; every answer except Confirm proof loops back to a fresh Judge the proof.
- **Nothing about a yes is stored.** No `confirmations`, no badge, no list of who agreed, no proof
  fingerprint on the plan item, no action that records or takes back a yes. The answered item says who and
  when, like any item. Old stored confirmations were removed by upgrade script
  `20261214-01-remove-proof-confirmations`.
- **Answering moves no status**, and nothing requires an answer before Complete.
- **Words:** say Judge, judge the proof; never "approve" (GitLab's word), "sign off" or "verify" (a review
  label).

## Demo This

- **Button:** `bucket-action/demo-this` (instructions `demo-proof`), beside the proof. Needs reproduce
  commands; works in any status; changes no status; **opens a session for the person when they have none**
  (`spawn: if-none`). It adds a Demo item to the plan and tells the person's session to place it.
- **The sub-agent** (`perform-demo-proof`) runs the reproduce commands as written: it stages the data first,
  opens the interactive result in the person's default browser at the screen the proof is about. When the
  commands serve no screen (tests only), it says nothing was opened and shows what they printed.
- **It never records a clip into the proof.** It asks before anything that changes shared state.

## Complete: the yes that finishes the work

- **The click is the person's yes to completing the work.** It finishes the plan's open "Complete the
  bucket" item (doc 6) and sends `complete-bucket` to the bucket's own session. The bucket stays In progress
  while the session works, with the verb "Completing".
- **The first message** gives the bucket's name, id and scope, the backend, what the app read and recorded,
  whether its proof was complete, the reference-only members, **the completion procedures of the source
  types its members are** (collected from each type's `spec.housekeeping.complete.steps`, overridden by the
  project's `complete_steps` or an instance's, marked "(team override)"), and the `bucket_complete` call.
- **What the session does:**
  0. **Step 0: read the live state** (step 2 of `conduct-bucket`, not the rest of the pass), one line per
     member.
  1. Read members **and the scratchpad**; any open to-do or "next" step in the scratchpad is part of
     completing; update the scratchpad as items finish.
  2. Complete each **driving** member by its source's procedure, for example merge the MR, transition the
     Jira ticket ("then confirm from Jira itself that the ticket now reads Done, not from what a command
     printed"), close the GitLab issue, resolve a tech-debt finding. **Complete is the go-ahead for these,
     including the irreversible ones.** A member with no procedure (a chat thread, an email, an event) is
     checked: answered, final, past. Reference members are left alone, unless the person's words show one is
     really part of the work (then mark it driving and complete it).
  3. **Confirm each driving item in its own system**, not from what a command printed.
  4. When every driving item is confirmed done and the scratchpad is clear, call `bucket_complete`. "The app
     checks nothing in the plan, so you check it first."
  5. If an item cannot be done (a failing pipeline, an open review, a transition no tool can make, an
     unreachable system), close what can be closed, name each blocker, and leave the bucket in progress with
     a verb like "Unblocking".
- After Completed, the reaper closes the session on the next tick; Reopen (in app code, no model) takes the
  bucket back to In progress.
- **Personal:** the Complete click alone records Completed.
- **Abandon** is the other ending: with a session, the session closes the work and puts the Abandoned stamp
  on last; it can close open MRs and tickets, which is why merging two buckets is done in chat in a set
  order (doc 0, principles).

## What is not built (from `product.md`)

- **No proof bar**: nothing says what proof a bucket owes; no team definition of done.
- **Longevity is not enforced**: the session writes it, nothing checks it, an MR without test evidence can be
  merged.
- **Reproduce commands run only on Demo This**, in a session the person started.
- **No reports**: only widgets (`proof-funnel`, `mr-proof-gap`) count proof.
