"""56-10 pre-deploy backup: SQLite online backup (L-125) of each instance's genesis.db and memory.db from a read-only
source, an integrity check and counts on each copy, plus installed.lock.json."""
import os
import shutil
import sqlite3
import sys
import time
from pathlib import Path

INSTANCES = {
    "main": Path("/Users/ramaswamy.u/.genesis"),
    "userb": Path("/Users/ramaswamy.u/.genesis-fleet/instances/userb/state"),
}
root = Path(sys.argv[1]) / time.strftime("%Y%m%d-%H%M%S")
root.mkdir(parents=True, mode=0o700)
os.chmod(root.parent, 0o700)


def backup(src: Path, dst: Path) -> None:
    s = sqlite3.connect(f"file:{src}?mode=ro", uri=True)
    d = sqlite3.connect(dst)
    with d:
        s.backup(d)
    s.close()
    d.close()


for name, state in INSTANCES.items():
    out = root / name
    out.mkdir(mode=0o700)
    for db in ("genesis.db", "memory.db"):
        src = state / db
        if not src.exists():
            print(f"{name} {db}: missing")
            continue
        backup(src, out / db)
        c = sqlite3.connect(out / db)
        ok = c.execute("PRAGMA integrity_check").fetchone()[0]
        extra = ""
        if db == "genesis.db":
            ver = c.execute("SELECT MAX(version) FROM schema_migrations").fetchone()[0]
            runs = c.execute("SELECT COUNT(*) FROM runs").fetchone()[0]
            extra = f" schema v{ver}, {runs} runs"
        c.close()
        print(f"{name} {db}: integrity {ok}{extra}, {(out / db).stat().st_size} bytes")
    lock = state / "installed.lock.json"
    if lock.exists():
        shutil.copy2(lock, out / "installed.lock.json")
        print(f"{name} installed.lock.json copied")
    else:
        print(f"{name} installed.lock.json: missing")
print(f"backup at {root}")
