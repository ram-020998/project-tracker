# 61-05 — Parser: the data-model extractor

> **Status:** SPEC-DRAFTED 2026-12-31. Repo: genesis (`packages/genesis-appian-parser/genesis_appian_parser/`). Parent:
> `specs/phase-61-data-model-and-app-copilot.md`. Built by **genesis-dev** after 61-02 (S2). Implements D7 and D8 (1).
> Draft rule: ADR-103 in `adr-drafts.md`. **The KB part of the parser's output must not change by one byte** (D7).
> **From 61-02's As built:** the facts must let 61-07 meet the view validators (61-02 As built decision 6): a table id
> is exactly `<data_source or '-'>|<NAME UPPERCASE>`, so record the data source wherever the XML gives it.

## 0. Probe the real XML first (L-117, L-078)

Before coding, read real record type, CDT and data store XML and record the shapes in the As built:

1. The fixture `tests/fixtures/AiDocumentCenterv4.3.1.zip` (38 record types, all `RDBMS_TABLE`).
2. A real GSS package, read-only: the newest `sync-application` run folder under the main instance's artifacts root
   that still holds its exported zip (find it with the run list; never copy it into the repo). If none is kept, say so
   and rely on (1) plus §1's hand-made fixtures; 61-23 re-checks on a live export.
3. For each, note: how a **synced** record type differs from a **classic** one in XML (the sync flag or source type;
   do not guess from the `_SYNCEDRECORD` name suffix, 61-01 §2.3), the classic source (`sourceType` value and what
   `sourceUuid` holds for a data store entity), the CDT appinfo annotations as written (`@Table`, `@Column`, `@Id`,
   `@GeneratedValue`, `@JoinColumn`, `@ManyToOne`, `@OneToMany`, `@OneToOne`, `@ManyToMany`), and the data store's data
   source element.

## 1. The module

- New package `genesis_appian_parser/data_model/` (`facts.py` dataclasses, `extract.py`, `__init__.py`), exported
  from the top-level `__init__` with **`DATA_MODEL_VERSION = 1`**, a constant of its own (L-099); `KB_FORMAT_VERSION`
  stays 1.
- **Input:** the raw XML text the parse already holds (`raw_by_uuid` from `_parse_all`, `api.py`) and each object's
  detected type. No second unzip, no change to `PackageReader`, `TypeDetector`, `ParserRegistry`, the type parsers,
  `_TYPE_SPECIFIC_FIELDS`, `_strip_sail` or `_code_free_metadata`. Its own XML parsing for the three types.
- **Output** (`facts.py`, every field present):

```text
DataModelFacts {
  version: int                       # DATA_MODEL_VERSION
  partial: bool                      # true for an incremental (KB-aware) parse: package objects only
  record_types: RecordTypeFacts[]
  cdts: CdtFacts[]
  data_stores: DataStoreFacts[]
  errors: { object_uuid: str | null, message: str }[]
}
RecordTypeFacts {
  object_uuid, name
  source_type: str | null            # as written, e.g. "RDBMS_TABLE"
  is_synced: bool                    # from the XML marker found in §0, never from the name
  table: str | null, data_source: str | null     # parsed from "TABLE@datasource" when the source is a table
  source_entity_uuid: str | null     # classic, data-store-entity-backed
  fields: { field_uuid, field_name, column: str | null, db_type: str | null,
            is_pk: bool, is_unique: bool, is_custom: bool }[]
  relationships: { uuid, name, target: str,     # target as written (uuid or name: 61-01 §2.3 saw a name)
                   type: str, source_field_uuid: str | null, target_field_uuid: str | null,
                   join_table: str | null }[]
  fact_hash: str
}
CdtFacts {
  object_uuid, name, qname, namespace: str | null
  table: str | null, schema: str | null
  fields: { name, type: str, column: str | null, is_pk: bool, is_list: bool, nullable: bool | null,
            relation: "many_to_one" | "one_to_many" | "one_to_one" | "many_to_many" | null,
            join_column: str | null, target_qname: str | null }[]
  fact_hash: str
}
DataStoreFacts {
  object_uuid, name, data_source: str | null
  entities: { entity_uuid, entity_name, cdt_qname }[]
  fact_hash: str
}
```

- **Never an expression (ADR-037):** custom record field expressions, source filters and source context expressions
  are not read into the facts; a custom field keeps `is_custom: true` and no column. A test scans the serialized facts
  for SAIL markers (`a!`, `rule!`, `fn!`, `cons!`, `#"_a-`) and fails on any.
- **`fact_hash`** = a stable hash of the fact's own fields, excluding anything that changes per export (L-079); it is
  what 61-06 diffs on.
- **Duplicates:** an object UUID appears once (first occurrence), as the KB does (L-032).
- **Errors never escape:** a failure on one object adds an `errors` row and skips that object; a failure of the whole
  extractor returns `DataModelFacts` with `errors` and empty lists. `parse()` never raises because of the extractor.

## 2. Attaching it to `parse()`

- `KbParseResult` (`result.py:94`) gains one last field, `data_model: DataModelFacts | None = None` (additive, default
  `None`). `parse()` fills it after the KB work, in both modes; in incremental mode only package objects are extracted
  and `partial` is true.
- Nothing that builds the KB reads `data_model`. The `sync-application` workflow (genesis-workflows, untouched, D13)
  passes the result to `KbStore.apply` unchanged; 61-06 reads the attribute there.
- `genesis/kb/blob.py`'s `_ResultShim` ignores the new key; the Hub blob is built from `KbStore.export_snapshot`, not
  from the parse result, so it does not change (D16). Note this in the As built with the line numbers you checked.

## 3. Tests and gates

- **The KB is byte-identical:** for the fixture package, the serialized `objects`, `edges`, `bundles`, `orphans` and
  `stats` (minus timing keys) are equal before and after this change (a golden captured from the pre-change code at
  the build base and committed with the test). This is the D7 guarantee; it must fail if any KB field moves.
- Extraction on the fixture: counts, a synced record type's columns and keys, a relationship with both field UUIDs.
- Hand-made XML fixtures in the **real shapes recorded in §0** (L-083): a classic data-store-entity-backed record type;
  a CDT with `@Table`, `@Id`, `@Column`, `@JoinColumn` + `@ManyToOne`, a list field with `@OneToMany`; a CDT with no
  `@Table`; a data store with two entities; a record type with a custom field (no expression stored).
- Incremental: `partial` true, only package objects present; the KB part as before.
- Determinism: two runs give equal facts and hashes. A broken object adds one `errors` row only.
- Gates: parser `pytest` + `ruff`; genesis app `pytest` (KB store and sync tests unchanged and green).

## 4. Done when

The extractor returns complete facts for the fixture and the §0 shapes, the KB golden is unchanged, and the As built
records the real XML markers (synced flag, classic source form, annotation spellings) for 61-07's derivation rules.

## As built

_Not built yet._

## Context manifest

```toml
areas    = ["parser"]
adrs     = ["ADR-036", "ADR-037", "ADR-074", "ADR-080"]
lessons  = ["L-031", "L-032", "L-035", "L-038", "L-077", "L-078", "L-079", "L-083", "L-099", "L-117"]
code     = ["genesis/packages/genesis-appian-parser/genesis_appian_parser/**", "genesis/packages/genesis-appian-parser/tests/**"]
docs     = ["tracker:specs/phase-61-data-model-and-app-copilot/61-01-findings.md", "tracker:specs/phase-61-data-model-and-app-copilot/adr-drafts.md"]
upstream = ["61-02"]
```
