#!/usr/bin/env bash
# 58-09: the acceptance store, an online-backup copy of ~/.genesis-57-12e (part 6's store: its recordings, packs, the
# stale create-evaluation:filled and a copy of the secrets), L-125. The source is left as it is.
set -euo pipefail
SRC="$HOME/.genesis-57-12e"
DST=/tmp/58-09/store
exec > /tmp/58-09/make-copy.log 2>&1
date -u +%FT%TZ
test ! -e "$DST" || { echo "refusing: $DST exists"; exit 1; }
mkdir -m 700 "$DST"
sqlite3 "$SRC/genesis.db" ".backup '$DST/genesis.db'"
sqlite3 "$SRC/memory.db" ".backup '$DST/memory.db'"
rsync -a --exclude 'genesis.db*' --exclude 'memory.db*' --exclude run --exclude .DS_Store "$SRC/" "$DST/"
chmod 700 "$DST"
echo "genesis.db: schema $(sqlite3 "$DST/genesis.db" 'select max(version) from schema_migrations') integrity $(sqlite3 "$DST/genesis.db" 'pragma integrity_check') fk_rows $(sqlite3 "$DST/genesis.db" 'pragma foreign_key_check' | wc -l)"
echo "memory.db: integrity $(sqlite3 "$DST/memory.db" 'pragma integrity_check')"
echo "runs: $(sqlite3 "$DST/genesis.db" "select group_concat(status||'='||n, ' ') from (select status, count(*) n from runs group by status)")"
echo "schedules enabled: $(sqlite3 "$DST/genesis.db" 'select count(*) from scheduled_jobs where enabled=1')"
echo "applications: $(sqlite3 "$DST/genesis.db" 'select count(*) from kb_applications')"
du -sh "$DST"
date -u +%FT%TZ
