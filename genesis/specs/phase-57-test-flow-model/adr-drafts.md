# Phase 57 — ADR drafts

> **Status:** PROPOSED 2026-12-02 (genesis-spec, from 57-01 D1–D26). genesis-dev keeps them in line with what is built
> (each sub-phase's As built names any drift). genesis-docs files them at 57-13 with `genesis-ctx add adr`. Numbers
> are provisional: use the next free ids at filing.

## ADR-095 — The test flow model

- **Status:** proposed (Phase 57).
- **Areas:** browser-testing, workflows-library, db, web-runs.
- **Rule (one line):** An application's test flow model — screens, workflow states on screens, and transitions between
  states — is recorded by people, proposed by agents, identified and validated by program code, kept in the per-app
  test workspace files and only indexed in genesis.db; it is never drawn by hand.
- **Context:** A data setup reaches only part of the way to a case's screen, and the steps in between belonged to
  nothing (57-01 §1–§2). Model-based testing solves this but fails in industry on the cost of hand-built models
  (57-01 §3). Genesis already derives actions and setups from recordings.
- **Decision:**
  - **Identity (D2):** a *screen* is a structural Appian location identified by its screen fingerprint; a *workflow
    state* belongs to one screen and is keyed (screen, state key); names are labels; the arriving action does not
    define a state.
  - **Fingerprint (D4, D27, D30):** required *place* (the URL path normalised by 57-02's R1: per-instance ids
    removed, the hosting page stub dropped) and *overlay* (the top modal dialog's label, or none); optional
    *structure* landmarks (view tabs, first heading, section labels), required only to break a clash. On a record
    view the record type is a landmark matched by "every observed view tab is in the stored set" (KB view stubs ∪
    tabs seen on QA, resolved at generation, never committed). Yes/no signals. *Identify* reads need two agreeing
    reads; an *expected-screen* check waits for the match up to a timeout; the login page and an unsettled page are
    never "here". *Stable* = two arrivals with different data agree; *unique* = no two screens of the app share it.
    One reader, in playwright-appian, used by the recorder and the generated specs.
  - **Verification (D5):** a state is checked by its screen fingerprint plus optional state assertions; a state with
    none is *route-verified*; two indistinguishable states on one screen need a person's confirmation.
  - **Authoring (D1, D3, D11, D16, D23):** the human marks states in the recorded window (wins); the agent proposes the
    rest; Record from here starts a recording at a known state; edges are (from, action, to), deduplicated across
    recordings.
  - **Storage (D13):** `screens/*.ts` (fingerprint + states), action `from`/`to` and input defaults, case
    `at`/`data`/`effect`, `fixtures/*.ts`; genesis.db holds a derived index deleted with its source.
  - **Lifecycle (D21):** proposed → accepted → verified → stale → broken, plus deprecated; provenance (capture id,
    time, QA, proposer, source action, KB sync). Planning uses accepted and verified only.
  - **Validation (D23):** unreachable states, unknown from/to, ambiguous fingerprints and indistinguishable states are
    reported and excluded from planning.
- **Consequences:** a Flow map per application (D14); the KB links screens to design objects through their stubs,
  which keeps impact-driven selection possible (D26). Old test code without states keeps running (D12).
- **Relates to:** ADR-078, ADR-079, ADR-081, ADR-082, ADR-083.

## ADR-096 — Route-planned execution and the regression walk

- **Status:** proposed (Phase 57).
- **Areas:** browser-testing, runs-worker, stories-workbench.
- **Rule (one line):** A case bound to a state runs after a program-planned route in an isolated execution instance;
  a failed prerequisite makes what follows Blocked, never Failed; the regression suite walks the graph's states and
  transitions and runs only the cases that ride along for free.
- **Context:** Appian writes cannot be undone, so branches cannot share a data instance; navigation failures must not
  read as product defects (ADR-084); running every case in regression would create a very large number of requests
  (57-01 D8).
- **Decision:**
  - **Execution model (D17):** route, execution instance (fresh browser context per role + fresh data; reset = a new
    instance), checkpoint, recovery (stop the route; downstream Blocked; no agent healing at run time), outcomes
    Passed / Failed / Blocked / Unverified / Stale / Skipped with distinct causes (assertion, infrastructure, state
    corruption, fixture).
  - **Scenarios (D6, D7):** run only their own cases; the planner packs them into as few data instances as it can and
    shows the request cost first.
  - **Data (D10, D20):** route values (recorded defaults, case overrides, runtime-resolved outputs) and fixtures;
    instance key = route + resolved inputs + fixture keys + role context + declared dependencies; fixtures discovered
    and validated before every run.
  - **Roles (D22):** a role change is a session boundary; the next role starts from its start state.
  - **Regression (D8, D9, D18, D19, D43):** a person selects regression **flows** — ordered routes from a role's start
    state to an end state, proposed by Genesis and confirmed by the person — and groups them into regression **packs**
    (many per application, usually happy paths); a pack run executes each flow as one instance on one request; a case
    marked *regression* rides along only when its state is on a flow of the pack, it needs no extra data and its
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

## ADR-081 amendment — Screens, fixtures and the orchestrator

- **Amends:** ADR-081.
- **Rule (one line):** The per-app workspace also holds screens (with states), fixtures and the new contract fields;
  executions go through one orchestrator with a legacy and a graph adapter and stay program-only.
- **Decision:** (D13, D24) The index is derived from the files by one reader; no form re-enters these facts.

## ADR-084 amendment — Blocked and Unverified go to the gate

- **Amends:** ADR-084.
- **Rule (one line):** In story verification, a failed prerequisite transition, checkpoint or fixture (Blocked) and an
  unbound case (Unverified) go to the gate, never to Implementation.
- **Decision:** (D11, D17) The gate prompt is built from the run's state (L-106) and offers Record from the nearest
  known state for an unbound case.

## ADR-087 amendment — Scheduling the regression walk

- **Amends:** ADR-087.
- **Rule (one line):** A user schedule may run an application's regression walk, beside a regression suite.
- **Decision:** (D8, D12) The Phase 51 regression suite stays schedulable.
