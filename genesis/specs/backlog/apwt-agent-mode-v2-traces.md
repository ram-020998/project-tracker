# Backlog — apwt agent mode writes v2 traces (landmarks, marks, Record from here)

> **Status:** 📝 BACKLOG (not scheduled). · Created 2026-12-08 from the Phase 57 part-4 planning discussion (the user
> asked whether an agent could do the acceptance recordings with apwt). · Areas: browser-testing, workflows-library,
> security. · Repos: playwright-appian (agent mode), genesis (capture intake), genesis-workflows (action-capture).
> · Depends on: Phase 57 released (apwt v0.4.0 trace v2, the flow model, D53/D54). · **Open questions for the user:
> §5, to be answered when this spec starts.**

## 1. Why

Phase 57 builds an application's flow graph (screens, states, transitions) from recordings (D1). Only the **human
recorder** (`apwt record`) writes the v2 trace the graph needs: screen landmarks, the person's toolbar marks and, for
Record from here, the start state. Agents in Genesis can already record through apwt's **agent mode**
(`record-start` / `record-stop` on a Genesis-opened session, ADR-083), but that writes a **v1** trace, so a
capture from it yields actions only, never screens or states. An agent therefore cannot add to the flow graph, and
every flow recording needs a person at the browser (as in 57-12 parts 2–4).

If agent mode wrote v2 traces, an agent could record flows on a program-opened QA session: for example
story-verification's `explore` step could feed the flow graph, and a recording pass of a live acceptance could be
agent-driven.

## 2. Current state (verified 2026-12-08)

- **Agent mode writes v1.** `playwright-appian/src/agent/log-to-trace.ts:281` stamps `schema_version:
  TRACE_SCHEMA_VERSION`, which is `playwright_appian.trace.v1` (`src/core/types.ts:134`; v2 is
  `TRACE_SCHEMA_VERSION_V2`, `:142`). The action log (`src/agent/action-log.ts`) records `record-start` /
  `record-stop` markers; `spec` / `log-to-trace` turn the entries between them into trace actions.
- **The agent CLI's capture commands** are `record-start`, `record-stop`, `spec` and `log`
  (`src/cli/help.ts:21`, `src/cli/agent/capture-commands.ts`). There is **no mark command**. A read-only
  `fingerprint` command exists (`src/cli/agent/observe-commands.ts:180`: place, dialog, landmarks by the stable read).
- **Only the human recorder writes v2.** `src/recorder/landmarks.ts:87` `withLandmarks` adds `landmarks`
  (start/end), a per-action `landmark` on a page change or dialog, `marks` from the toolbar (`src/recorder/toolbar.ts`)
  and `start_state` with `--route` (Record from here, D29; `src/cli/index.ts:147-149`). Since 57-15 F6 it also records
  `tabs[]` with the opener.
- **Genesis starts recordings only through the human recorder.** `genesis/testexec/recording.py:334` and `:338`
  (`login.record_start` / `record_start_route`, `integrations/apwt/client.py:302`, `:321`). A v2 trace with an older
  action-capture is refused (`recording.py:564`, D37).
- **An agent recording today:** story-verification's `explore` step (`genesis-workflows/workflows/story-verification/
  graph.py:18-22`) wraps its visits in `record-start` / `record-stop` on sessions Genesis opened and signed in
  (credentials only in that subprocess, ADR-083) and writes `exploration.json`. It does not feed action-capture or the
  flow graph.
- **An agent outside a Genesis run** (a role agent in kiro-cli) has no Genesis-opened session; signing in itself would
  put the test users' credentials in its hands (ADR-083 forbids it).

## 3. Scope (to be decided in the phase's Q&A)

### 3.1 playwright-appian: agent mode writes v2

1. **Landmarks from the fingerprint reader.** At `record-start` and at `record-stop`, and after every logged action
   that changes the page group or opens or closes a dialog, agent mode takes the same stable read the recorder takes
   (one reader, L-109: `src/fingerprint/**`), and `log-to-trace` emits `landmarks` and the per-action `landmark`
   exactly as `withLandmarks` does. Same settle rules as the recorder (D27).
2. **A `mark` command.** `apwt -s <session> mark --name <state>` (and an undo) records a mark after the last logged
   action with the current fingerprint, as the toolbar does. It never types into or blurs a field.
3. **Record from here.** `record-start --route <module>` (or the same `--route` the recorder takes) drives the
   route to the start state inside the session first, then starts the recording and writes `start_state`, refusing
   when the expected screen is wrong (D29, the A4 refusal).
4. **Tabs.** The `tabs[]` opener record of 57-15 F6, so the one-tab refusal applies.
5. **Contract.** The output validates against `src/core/trace-schema.ts` v2; a parity test generates the same v2 keys
   from a recorder trace and an agent trace of the same flow; the generator still ignores the v2 keys. Minor version
   bump (additive, like 57-04).

### 3.2 Genesis and action-capture: take an agent-recorded v2 trace as a capture

1. **Intake.** A capture can be started from an agent trace recorded on a session Genesis opened (ADR-083), not
   only from the human recorder. Where it comes from is a design question: a workflow step that records (e.g.
   story-verification `explore`, or a new "record a flow" agent workflow), and/or a Genesis-owned way for an outside
   agent to ask for a signed-in QA session without receiving credentials.
2. **Provenance.** An agent's marks are **agent** proposals, never the human's (D3: the human's marks win). The
   capture review says which marks came from an agent; the lifecycle and the evidence carry `proposer: agent`.
3. **Same checks.** Everything 57-07 and 57-15 apply to a human capture applies unchanged: program checks and flags
   (D34), typed values never landmarks (D51; agent mode's typed values come from its logged `fill`/`select`
   arguments), other-role data (D50/D52), one tab (F6), the reuse state map (D54), multi-start actions (D53).
4. **Typing.** An agent's `fill` is not a person's keystrokes; confirm the trace's input entries are the same shape
   as the recorder's (57-12 A2 counted input vs key entries).

## 4. Constraints

ADR-081 (files are the home; executions program-only), ADR-082 (QA only, as the app's test users, UI only),
ADR-083 (program-opened, QA-pinned sessions; credentials never reach the agent; isolation is Phase 52), ADR-086
(trust is the projected agent), ADR-089 (escalation), L-101 (`npx --no-install`), L-105 (scrub traces and reports),
L-109 (one fingerprint reader), L-117 (probe the engine with the product's own shapes), D1/D3/D16/D29/D37 of Phase 57.

## 5. Questions for the user (answer when this spec starts)

Not answered yet. genesis-spec asks them one at a time at the start of the phase's Q&A and records each answer as a
decision in the findings.

1. **Goal.** Is the goal agent-recorded **product** flows (an agent extends the graph), **acceptance automation** (an
   agent replaces the person in a live pass), or both? Acceptance of the human recorder still needs a person.
2. **Agent marks.** Do agent marks need a human confirm before they name a state, or do they enter as agent
   proposals the person reviews in the capture review, as today?
3. **Session for an outside agent.** Which entry point gives an outside agent (a role agent in kiro-cli) a signed-in
   QA session without credentials, and does that wait for agent isolation (Phase 52, ADR-083)?
4. **Intake.** Where does an agent capture come from: a workflow step that records (story-verification `explore`, a
   new "record a flow" workflow), the outside-agent session of question 3, or both (§3.2.1)?
5. **Typing.** An agent's `fill` is not a person's keystrokes: must the agent trace's input entries match the
   recorder's shape exactly, or is a marked difference acceptable (§3.2.4)?
6. **Cost.** What credit cost per agent recording pass is acceptable, compared with a person's few minutes per
   recording?

## 6. First step

A probe (L-117): on a QA copy, one agent session records the Evaluation create flow with `mark` at three states; diff
its v2 trace against a human recording of the same flow (landmarks, per-action landmarks, marks, input entries), and
run both through action-capture to compare the proposals.
