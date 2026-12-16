#!/usr/bin/env bash
# 58-09 CI-image run of the combined Phase 57 + 58 genesis candidate (54b187fc), python:3.13, mirroring
# .gitlab-ci.yml's four package jobs (L-112). Run with docker run --init. Copied from 56-10's run-genesis.sh.
set -u
exec > /out/genesis-run.txt 2>&1
cd /src/genesis
echo "== install $(date -u +%FT%TZ)"
scripts/install-packages.sh --editable --dev --no-model --python python > /out/install.txt 2>&1
echo "install exit=$?"
python -c "import importlib.metadata as m; print({n: m.version(n) for n in ('genesis','genesis-core','kiro-agent-sdk','genesis-appian-parser')})"
command -v node npm npx || echo "no node/npm/npx in the image (expected)"

echo "== genesis app $(date -u +%FT%TZ)"
ruff check genesis; echo "ruff genesis exit=$?"
pytest -q -p no:warnings -ra --tb=long > /out/genesis-pytest.txt 2>&1
echo "pytest genesis exit=$?"
grep -E "^(FAILED|ERROR)" /out/genesis-pytest.txt
grep -E "^SKIPPED" /out/genesis-pytest.txt | grep -iE "node|tsc|typescript|parse" | head -20
tail -n 1 /out/genesis-pytest.txt

echo "== genesis-core $(date -u +%FT%TZ)"
(cd packages/genesis-core && ruff check genesis_core && pytest -q -p no:warnings > /out/core.txt 2>&1; echo "core exit=$?"; tail -n 1 /out/core.txt)
echo "== kiro-agent-sdk $(date -u +%FT%TZ)"
(cd packages/kiro-agent-sdk && ruff check src tests && pytest -q > /out/sdk.txt 2>&1; echo "sdk exit=$?"; tail -n 1 /out/sdk.txt)
echo "== genesis-appian-parser $(date -u +%FT%TZ)"
(cd packages/genesis-appian-parser && ruff check . && pytest -q > /out/parser.txt 2>&1; echo "parser exit=$?"; grep -E "^(FAILED|ERROR)" /out/parser.txt; tail -n 1 /out/parser.txt)
echo "== done $(date -u +%FT%TZ)"
