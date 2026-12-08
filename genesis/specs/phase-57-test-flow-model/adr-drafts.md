# Phase 57 — ADR drafts

> **Status:** PROPOSED 2026-12-02 (genesis-spec, from 57-01 D1–D26); brought in line with the build on 2026-12-05
> (D27–D47 and the 57-12 part 1 review, finding 3); D53 and D54 added on 2026-12-07. genesis-docs files them at 57-13 with `genesis-ctx add adr`.
> Numbers are provisional: use the next free ids at filing.

## ADR-095 — The test flow model

- **Status:** proposed (Phase 57).
- **Areas:** browser-testing, workflows-library, db, web-runs.
- **Rule (one line):** An application's test flow model — screens, workflow states on screens, and transitions between
  states — is recorded by people, proposed by agents, identified and validated by program code, and declared in the
  per-app test workspace files; genesis.db holds the index derived from those files plus program-held evidence and
  lifecycle; the model is never drawn by hand.
- **Context:** A data setup reaches only part of the way to a case's screen, and the steps in between belonged to
  nothing (57-01 §1–§2). Model-based testing solves this but fails in industry on the cost of hand-built models
  (57-01 §3). Genesis already derives actions and setups from recordings.
- **Decision:**
  - **Identity (D2):** a *screen* is a structural Appian location identified by its screen fingerprint; a *workflow
    state* belongs to one screen and is keyed (screen, state key); names are labels; the arriving action does not
    define a state. Different places are different screens; the same screen under different hosting site pages is
    one (D32).
  - **Fingerprint (D4, D27, D30):** required *place* (the URL path normalised by 57-02's R1: per-instance ids
    removed, the hosting page stub dropped) and *overlay* (the top modal dialog's label, or none); optional
    *structure* landmarks (view tabs, first heading, section labels), required only to break a clash. On a record
    view the record type is a landmark matched by "every observed view tab is in the stored set" (KB view stubs ∪
    tabs seen on QA, resolved at generation, never committed). Yes/no signals. *Identify* reads need two agreeing
    reads; an *expected-screen* check waits for the match up to a timeout; the login page and an unsettled page are
    never "here". *Stable* = two arrivals with different data agree; *unique* = no two screens of the app share it.
    One reader, in playwright-appian, used by the recorder and the generated specs. An older apwt refuses a v2 trace
    (D37).
  - **Verification (D5, D40):** a state is checked by its screen fingerprint plus optional labelled state assertions;
    a state with none is *route-verified*; two indistinguishable states on one screen need a person's confirmation.
  - **Authoring (D1, D3, D11, D16, D23, D29, D34):** the human marks states in the recorded window (wins); the agent
    proposes the rest; Record from here (the recorder drives the route, then records) starts a recording at a known
    state; edges are (from, action, to), deduplicated across recordings; an action may start from several states,
    one transition per (action, from) pair with its own evidence and lifecycle, and a reuse from a new state adds a
    start, never replaces one (D53, m0032); a capture that reuses a stored screen maps its states onto the stored
    ones (D54); a capture proposal with an open program flag
    cannot be accepted.
  - **Storage (D13):** declared in the files — `screens/*.ts` (fingerprint + states), action `from`/`to` and input
    defaults, case `at`/`data`/`effect`/`fixtures`/`depends_on`, `fixtures/*.ts`. genesis.db holds (1) the index
    derived from the files by one reader and deleted with its source, (2) program-held evidence (arrivals, replays,
    observed view tabs) and the lifecycle with provenance, and (3) people's selections that are not code: regression
    marks, regression packs and flows, target screens (D9, D11, D43).
  - **Lifecycle (D21):** proposed → accepted → verified → stale → broken, plus deprecated; provenance (capture id,
    time, QA, proposer, source action, KB sync). Planning uses accepted and verified only; an accepted element on a
    route makes the result at best Unverified.
  - **Validation (D23, D30, D39):** unreachable states, unknown references, ambiguous fingerprints, indistinguishable
    states, ambiguous record types and role hand-offs with no entry are reported and excluded from planning; view tabs
    seen only on QA and a KB without URL stubs are warnings.
- **Consequences:** a Flow map per application (D14, D31); the KB links screens to design objects through their stubs,
  which keeps impact-driven selection possible (D26). Old test code without states keeps running (D12).
- **Relates to:** ADR-078, ADR-079, ADR-081, ADR-082, ADR-083.

## ADR-096 — Route-planned execution and regression packs

- **Status:** proposed (Phase 57).
- **Areas:** browser-testing, runs-worker, stories-workbench.
- **Rule (one line):** A case bound to a state runs after a program-planned route in an isolated execution instance; a
  failed prerequisite makes what follows Blocked, never Failed; regression runs person-selected flows grouped into
  packs, each flow one route on one request, plus the marked cases that ride along on it for free.
- **Context:** Appian writes cannot be undone, so branches cannot share a data instance; navigation failures must not
  read as product defects (ADR-084); running every case in regression would create a very large number of requests
  (57-01 D8); a program cannot tell from the graph which step after a role hand-back needs the other role's result
  (57-01 D41, D43).
- **Decision:**
  - **Execution model (D17, D27, D35):** route, execution instance (fresh browser context per role + fresh data;
    reset = a new instance), checkpoint (an expected-screen check with a timeout, then the state's assertions),
    recovery (stop the route; downstream Blocked; no agent healing at run time). Outcomes Passed / Failed / Blocked /
    Unverified / Stale / Skipped, stored per route step, each with a cause: assertion, infrastructure,
    state_corruption, prerequisite, fixture or unbound.
  - **Scenarios (D6, D7, D33, D36):** run only their own cases; the planner packs them into as few data instances as
    it can and shows the request cost first (an upper bound: there is no "creates" marker); a mutating case on a
    fixture is a warning.
  - **Data (D10, D20):** route values (recorded defaults, case overrides, runtime-resolved outputs) and fixtures;
    instance key = route + resolved inputs + fixture keys + role context + declared dependencies; fixtures discovered
    and validated before every run.
  - **Roles (D22, D41):** a role change is a session boundary; the next role starts from its start state; a route may
    hand back to a role it already used, never through an empty session.
  - **Regression (D9, D19, D43, D45):** a person selects regression **flows** — ordered routes from a role's start
    state to an end state, proposed by Genesis through the via states the person names and confirmed by the person —
    and groups them into regression **packs** (many per application, usually happy paths). A pack run executes each
    valid flow as one instance on one request; a broken flow reads Blocked and a stale one Stale, never skipped. A case
    marked *regression* rides along only when its state is on a flow of the pack, it needs no extra data, and its
    declared effect is read-only or navigation.
  - **Orchestrator (D24):** one orchestrator with a legacy adapter (today's path, frozen) and a graph adapter, one
    result model.
- **Relates to:** ADR-081, ADR-082, ADR-083, ADR-084, ADR-087.

## ADR-078 amendment — Scenarios are screen-first groups, cases carry a target screen

- **Amends:** ADR-078.
- **Rule (one line):** A scenario is a curated group of a story's cases, preferably on one screen; a case carries a
  target screen; Test Design no longer composes end-to-end journey scenarios or hand-off cases.
- **Decision:** (D6, D7, D11) Hand-off checks are ordinary cases on the screen where they are verified; the planner
  supplies the route. Existing finalized scenarios are untouched (D12).

## ADR-081 amendment — Screens, fixtures, routed specs and the orchestrator

- **Amends:** ADR-081.
- **Rule (one line):** The per-app workspace also holds screens (with states), fixtures and the new contract fields;
  routed specs are generated into each run's checkout and never committed; executions go through one orchestrator with
  a legacy and a graph adapter and stay program-only.
- **Decision:** (D13, D24, D30, D46) The index is derived from the files by one reader; no form re-enters these facts
  (a case's effect is shown, not edited, in the UI). Routed specs embed values resolved at run time (the record-type
  view-stub set, D30), so the run's `plan.json` and the execution row, not committed files, make a routed run
  reproducible.

## ADR-084 amendment — Only a product defect goes to Implementation

- **Amends:** ADR-084.
- **Rule (one line):** In story verification, the card goes to Done only when every story case Passed and to
  Implementation only for a Failed case the triage classes as a product defect; Blocked, Unverified, Stale and Skipped
  cases, and cases the binding gate is still asked about, go to the gate.
- **Decision:** (D11, D17, 57-09) A failed prerequisite transition, checkpoint or fixture reads Blocked; an unbound
  case Unverified; a script defect Unverified. Before cases run, a **binding gate** asks the person when a proposed
  state disagrees with the case's target screen, names an unknown state, or no state fits (confirm, retry, leave
  unbound, send back, stop). The gate prompts are built from the run's state (L-106) and offer Record from the
  nearest known state. A refused card move keeps its reason, shown on the card.

## ADR-087 amendment — Scheduling a regression pack

- **Amends:** ADR-087.
- **Rule (one line):** A user schedule may run one regression pack of an application (at most one schedule per pack),
  beside a Phase 51 regression suite.
- **Decision:** (D12, D43) The handler decides only from the schedule row and durable tables (L-124); a retired pack's
  schedule is skipped with a reason. The Phase 51 regression suite stays schedulable.
