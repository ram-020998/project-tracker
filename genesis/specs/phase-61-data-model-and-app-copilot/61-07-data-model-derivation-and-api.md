# 61-07 — Data-model derivation and the read API

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`genesis/kb/data_model.py` new, `genesis/api/applications.py`).
> Parent: `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-06 (S4). Implements D7, D10,
> D14 (10)–(11), D16 and the 61-02 §2.1 route. Read 61-05's As built (the real XML markers) and 61-06's first.
> **From 61-02's As built (decision 6, built validators the route's output must pass):** an `error` only on `failed`
> (one line); `kb_changed_since == (kb_sync_id > built_sync_id)`, false when either is null; `not_built` has no
> `built_sync_id`; a non-`ready` view has **no tables, relationships, other types or groups**; `Table.id` exactly
> `<data_source or '-'>|<NAME UPPERCASE>`; ≥ 1 representation; `Column.source` names a key set in `field_names`;
> `ColumnFieldNames` is a model with all three keys (null where absent); table ids unique; every relationship end and
> group member is a table of the view; an unavailable business grouping has no groups and is not stale. The stub's
> path, query model and `response_model` stay; `copilot.wire.ROUTES` names this sub-spec. Refusals are `{detail, code}`.
> **From 61-03 (D19, D22):** `other_types` is still produced (the page does not show it); the palette has **8** colours
> (`--tile-0..7-fg`), so `Group.color` is an index the web takes mod 8.

## 1. Pure derivation (`genesis/kb/data_model.py`)

`derive(facts_rows, business_map | None) -> (tables, relationships, other_types, groupings)` — pure, no DB, no I/O;
the route does the reads. Deterministic: the same input gives the same output in the same order.

### 1.1 Table identity (D7, D14 (11))

1. **Synced and classic table-backed record types** give `(data_source, TABLE)` from their facts.
2. **Classic data-store-entity-backed record types**: `source_entity_uuid` → the data store entity → its `cdt_qname` →
   that CDT's `table`; `data_source` = the data store's.
3. **CDTs with `table`**: `data_source` = the data store whose entity uses the CDT; a CDT in no data store has an
   unknown data source.
4. Identity = `(data_source, upper(table))`, id `"<ds or '-'>|<UPPER>"`. A representation with an **unknown** data
   source joins the one table of that name with a known data source when exactly one exists; otherwise it stays
   `"-|<UPPER>"`. Two known data sources with the same table name are two tables.
5. Every representation of a table is listed (`kind`, uuid, name), ordered synced → record → cdt.

### 1.2 Columns (D7 precedence)

Merge by upper-cased column name. `type`, `is_pk`, `is_unique` and `nullable` come from the first representation in
the order synced record → classic record → CDT that has the column; `field_names` lists each representation's field
name; `source` names the supplier. A CDT field with no column (a nested CDT type) is not a column (it becomes an
inferred relationship, §1.3). Record custom fields have no column and are not shown. Column order: primary keys first,
then the supplier's field order.

### 1.3 Relationships

- **Record (solid):** each record type relationship → `from_table` = the owner's table, `to_table` = the target record
  type's table, resolving `target` by uuid **or** name (61-01 §2.3 saw a name); columns from the field uuids;
  `cardinality` from the type. A `ONE_TO_MANY` on A and its mirror `MANY_TO_ONE` on B over the same column pair become
  **one** relationship (the many-to-one direction kept).
- **Inferred (dashed):** a CDT field whose `target_qname` is a CDT with a table → from the CDT's table to that table;
  `cardinality` from the JPA relation, else `is_list` → one-to-many, else many-to-one; `to_columns` from
  `join_column` when present. Dropped when a record relationship already joins the same pair over the same column.
- A relationship whose either end is not a table (unresolved, no table) is dropped and counted in the As built's
  probe numbers.

### 1.4 Other data types (D7, D14 (10))

`no_table` — a CDT with no table that joined no table; `non_table_source` — a record type whose source is not a table
(process, web service, expression: the `source_type` values recorded in 61-05 §0); `unresolved` — a classic record
type whose entity or CDT cannot be found.

### 1.5 Groupings (D10)

- **Connection:** connected components over the relationships; a component of more than 40 tables is split by a
  deterministic, dependency-free community step (label propagation with tie-breaks by table id; a fixed iteration cap);
  tables with no relationship go to one "No relationships" group (the mockup's label). A group's label = its most connected table's name
  (inbound + outbound, ties by name); its id = a stable hash of its sorted table ids.
- **Name prefix:** drop the longest `_`-token prefix shared by ≥ 80 % of table names (e.g. `AS_`), group by the next
  token (`GSS`, `GAM`, …) and, for groups over 40, by the token after; groups of one table go to "Other".
- **Business entity:** from the current business map (`kb_business_maps`, `release_label IS NULL`): each entity's
  `evidence.object_uuids` → the tables whose representations those objects are; a table cited by several entities goes
  to the first in the map's order; uncited tables → "Other". `available` when a map row exists; `stale` when its status
  is `stale`.
- `color` = a stable index from the group id over the 8-colour palette (D22).

## 2. The route

`GET /api/applications/{app_uuid}/data-model` replaces the 61-02 stub:

- `404 app_not_tracked`; reads `DataModelStore.current_facts` + `status`, the latest succeeded KB sync of any kind
  (`kb_syncs`), the current business map, and `ApplicationSyncService.sync_running` (the one reader, L-109).
- `status.state`: no status row → `not_built`; `partial` and `failed` as stored; `ready` otherwise.
  `kb_changed_since` = latest KB sync id > `built_sync_id` (D16). Tables etc. are `[]` unless `ready`.
- Blocking reads run in FastAPI's threadpool (a sync `def` route). An in-process cache keyed by
  `(app_uuid, built_sync_id, business-map id + status)` avoids re-deriving on every poll.
- Budget: for 300 tables / 600 relationships, derivation under 200 ms on the dev machine (record the number).

## 3. Tests and gates

- Derivation unit tests from 61-05-shaped facts: a table with all three representations becomes one table; the
  unknown-data-source join rule (one match, two matches); two data sources, one name → two tables; column precedence
  and `field_names`; mirror relationships merged; an inferred line dropped under a record line; each `other_types`
  reason; each grouping (component split above 40; prefix stripping; business entity first-wins, "Other", stale);
  colours stable across calls; determinism.
- Route tests over a real store (61-06) for every `status.state`, `kb_changed_since` after a simulated hub-pull sync,
  and the 61-02 fixtures produced from the same inputs (contract parity, L-011).
- A scale test: synthetic 300 / 600 facts derive within budget.
- Gates: genesis `pytest` + `ruff`; web contract tests still parse the fixtures.

## 4. Done when

The route returns the 61-02 shape for every state; the GSS fixture yields one box per table with no duplicates across
CDT / Record / Synced; the As built records the GSS counts (tables, record vs inferred lines, other types, groups per
grouping) for the 61-23 live comparison.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["kb-sync"]
adrs     = ["ADR-028", "ADR-037", "ADR-039", "ADR-074"]
lessons  = ["L-011", "L-026", "L-034", "L-039", "L-095", "L-109", "L-139"]
code     = ["genesis/genesis/kb/data_model.py", "genesis/genesis/kb/data_model_store.py", "genesis/genesis/api/applications.py"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-02-api-and-contract.md"]
upstream = ["61-05", "61-06"]
```
