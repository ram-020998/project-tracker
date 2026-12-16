#!/usr/bin/env bash
# 58-09 A15 (57-20 §9): install action-capture 0.10.0 and genesis-test-authoring 0.11.0 on the store copy
# (/tmp/58-09/store) from the clean genesis-workflows checkout 990d33a (LocalSource, ref "local"). Main's library and
# lockfile are not touched (GENESIS_STATE_DIR points at the copy).
set -euo pipefail
exec > /tmp/58-09/install-on-copy.log 2>&1
export GENESIS_STATE_DIR=/tmp/58-09/store
export GENESIS_ARTIFACTS_DIR=/tmp/58-09/store/artifacts
GW=/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis-workflows
G=/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis/.venv/bin
date -u +%FT%TZ
git -C "$GW" rev-parse --short HEAD; git -C "$GW" status --short | wc -l
"$G/genesis" install --from "$GW" action-capture
"$G/python" - <<'EOF'
from genesis.runtime.settings import Settings
from genesis.dist.local import LocalSource
from genesis.dist.skill_install import SkillInstaller
s = Settings.load()
assert str(s.state_dir).startswith("/tmp/58-09/store"), s.state_dir
inst = SkillInstaller(LocalSource("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis-workflows"), s.skills_dir, s.lockfile_path)
lock = inst.install_selection(["genesis-test-authoring"], ref="local")
print("skill", lock.skills["genesis-test-authoring"].version, lock.skills["genesis-test-authoring"].ref)
print("workflow action-capture", lock.workflows["action-capture"].version if hasattr(lock, "workflows") else "?")
EOF
python3 -c "import json; d=json.load(open('/tmp/58-09/store/installed.lock.json')); print({k: d['workflows'][k]['version'] for k in ('action-capture','test-execution','story-verification','test-design-analysis')}); print({k: v['version'] for k, v in d.get('skills', {}).items()})"
python3 -c "import json; d=json.load(open('/Users/ramaswamy.u/.genesis/installed.lock.json')); print('main lock unchanged? action-capture', d['workflows']['action-capture']['version'])"
date -u +%FT%TZ
