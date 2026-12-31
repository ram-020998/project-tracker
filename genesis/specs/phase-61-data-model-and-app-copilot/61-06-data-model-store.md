# 61-06 — Data-model store: m0035, the facts, the write from the sync, status

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`genesis/db/migrations/m0035_data_model.py`,
> `genesis/kb/data_model_store.py` new, `genesis/kb/store.py`). Parent: `specs/phase-61-data-model-and-app-copilot.md`.
> Built by **genesis-dev** after 61-05 (S3). Implements D8 (2)–(5). Draft rule: ADR-103. Read 61-05's As built first.

## 1. Migration m0035 (DB v35)

Forward-only, additive, `CREATE TABLE IF NOT EXISTS` (the m0008 style), registered in `genesis/db/migrations/__init__.py`.

```sql
kb_dm_facts(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  app_uuid TEXT NOT NULL REFERENCES kb_applications(app_uuid) ON DELETE CASCADE,
  object_uuid TEXT NOT NULL,
  object_type TEXT NOT NULL CHECK (object_type IN ('record_type','cdt','data_store')),
  name TEXT NOT NULL,
  facts_json TEXT NOT NULL,            -- one RecordTypeFacts | CdtFacts | DataStoreFacts (61-05 §1)
  fact_hash TEXT NOT NULL,
  extractor_version INTEGER NOT NULL,
  valid_from_sync INTEGER NOT NULL,
  valid_to_sync INTEGER,               -- NULL = current (SCD-2, as kb_objects)
  UNIQUE(app_uuid, object_uuid, valid_from_sync)
)
-- index: (app_uuid, valid_to_sync), (app_uuid, object_uuid)
kb_dm_status(
  app_uuid TEXT PRIMARY KEY REFERENCES kb_applications(app_uuid) ON DELETE CASCADE,
  state TEXT NOT NULL CHECK (state IN ('ready','failed','partial')),
  base_sync_id INTEGER,                -- the last complete (non-partial) extraction applied
  base_version INTEGER,                -- its extractor_version
  built_sync_id INTEGER,               -- the last sync whose facts were applied (complete or partial)
  built_at TEXT,
  error TEXT,
  updated_at TEXT NOT NULL
)
```

The `kb_` prefix keeps the tables in the KB namespace that untrack clears (`KbStore.untrack_application`,
`genesis/kb/store.py:119`). No other table changes (D7).

## 2. `DataModelStore` (`genesis/kb/data_model_store.py`)

- `apply_facts(app_uuid, sync_id, facts, *, mode)` — one transaction, write lock first (`BEGIN IMMEDIATE`, L-091):
  - `baseline` / `full` with a complete `facts` (`partial` false): for each object, open a new row when it is new or its
    `fact_hash` changed (closing the old one); close every current row whose object is absent. State `ready`,
    `base_sync_id = built_sync_id = sync_id`, `base_version = facts.version`.
  - `incremental` with `partial` true: open or replace only the package objects' rows; **never close** an absent one
    (L-077; removals arrive with the next full sync, as for the KB). `built_sync_id = sync_id`; the state stays `ready`
    only when a complete base exists at the current `DATA_MODEL_VERSION`, else `partial`.
  - A partial result under `baseline` / `full`, or a complete one under `incremental`, is **refused** in the store
    itself (the 45-01 guard, L-077), recorded as `failed`.
  - `facts.errors` are kept in `kb_dm_status.error` (first line + count) while the state follows the rules above.
- `record_failure(app_uuid, sync_id, message)` — `state = 'failed'`, `error`, `updated_at`; facts untouched.
- `current_facts(app_uuid) -> list[row]`, `status(app_uuid) -> row | None` — read-only helpers for 61-07.
- `delete_app(app_uuid)` — rows of both tables; called from `untrack_application` **before** `kb_syncs` and
  `kb_applications` are deleted (explicit, besides the FK cascade, L-103).

## 3. The write from the sync

- `KbStore.apply` (`genesis/kb/store.py:299`) calls `DataModelStore.apply_facts` **after** its own transaction has
  committed, with the same `sync_id` and `mode` (`delta` → `full` as today), when the result has a non-`None`
  `data_model` attribute. A result without it (an older parser, the Hub `_ResultShim`) is a no-op.
- **Failure isolation (D8 (4)):** any exception from the facts write is caught, logged at ERROR with the app and sync id
  (loud, L-058), recorded with `record_failure`, and **not** raised; `apply` returns the KB counts as before and the
  sync succeeds. `apply` is blocking and already runs off the event loop in the worker (L-026); the facts write adds no
  async work.
- `hydrate_from_blob` (Hub pull) is **not** changed (D16): it writes no facts; 61-07's status compares sync ids to show
  "KB changed since".
- No change to the `sync-application` workflow (D13).

## 4. Tests and gates

- m0035 on an empty DB and on an online-backup copy of a v34 store (L-125): `current_version` 35, `integrity_check` ok,
  `foreign_key_check` empty.
- `apply_facts`: baseline opens all; full diffs by hash (changed → new version, unchanged → untouched, absent → closed);
  incremental replaces package objects and closes nothing; the two refusals; the `partial` state for an app with no
  complete base; a `DATA_MODEL_VERSION` bump makes the state `partial` until a full sync.
- Through the real `KbStore.apply` with a fake parse result carrying 61-05 facts: KB counts unchanged by the facts;
  an injected facts-write failure leaves the KB sync succeeded and the status `failed` (L-093: the KB rows are stored
  before anything reports success).
- Untrack deletes both tables' rows; a second app is untouched.
- Gates: genesis `pytest` + `ruff`; the `sync-application` workflow's own tests in genesis-workflows still pass against
  this genesis (run them, do not change them).

## 5. Done when

A full sync of the GSS fixture leaves complete current facts and `ready`; incremental and failure paths behave as §2–§3;
the KB tables are byte-for-byte what they were before for the same input.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["db", "kb-sync"]
adrs     = ["ADR-030", "ADR-036", "ADR-037", "ADR-047", "ADR-074"]
lessons  = ["L-026", "L-032", "L-058", "L-077", "L-080", "L-091", "L-093", "L-102", "L-103", "L-125"]
code     = ["genesis/genesis/db/migrations/m0035_data_model.py", "genesis/genesis/kb/store.py", "genesis/genesis/kb/data_model_store.py"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-01-findings.md", "tracker:specs/phase-61-data-model-and-app-copilot/adr-drafts.md"]
upstream = ["61-05"]
```
