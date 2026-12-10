"""57-19 probe: Genesis's table over the harness picks → harness-checks.ts (the screen-file form)."""
import json
from pathlib import Path

from genesis.testexec import picked_checks as pc

HERE = Path(__file__).parent
picks = json.loads((HERE / "harness-picks.json").read_text())["picks"]
rows, notes = pc.picked_entries(picks, pc.Ctx())
lines = ["import { expect } from '@playwright/test';", "import { appianOf } from './lib';", "",
         "export const checks = {"] + [f"  {json.dumps(r['label'])}: {r['source']}," for r in rows] + \
        ["};", "void expect;", ""]
(HERE / "harness-checks.ts").write_text("\n".join(lines))
print([r["label"] for r in rows], notes)
