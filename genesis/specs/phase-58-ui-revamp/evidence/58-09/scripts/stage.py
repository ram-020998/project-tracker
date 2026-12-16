"""Copy a git working tree (tracked + new, not ignored; deleted files skipped) into a staging folder (56-10's stage.py)."""
import shutil
import subprocess
import sys
from pathlib import Path

src = Path(sys.argv[1])
dst = Path(sys.argv[2])
out = subprocess.run(
    ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    cwd=src, check=True, capture_output=True,
).stdout.decode()
copied = skipped = 0
for rel in sorted(set(filter(None, out.split("\0")))):
    s = src / rel
    if not s.exists() and not s.is_symlink():
        skipped += 1
        continue
    d = dst / rel
    d.parent.mkdir(parents=True, exist_ok=True)
    if s.is_symlink():
        d.symlink_to(s.readlink())
    else:
        shutil.copy2(s, d)
    copied += 1
print(f"{src.name}: copied {copied}, skipped (deleted) {skipped}")
