#!/usr/bin/env bash
# 56-10 CI-image run of the genesis v0.85.0 release candidate (19d9ee5f + the version bump + the rebuilt web/static),
# python:3.13, mirroring .gitlab-ci.yml's four package jobs (L-112). Run with docker run --init.
set -u
cd /src/genesis
echo "== install $(date -u +%FT%TZ)"
scripts/install-packages.sh --editable --dev --no-model --python python > /out/install.txt 2>&1
echo "install exit=$?"
python -c "import importlib.metadata as m; print({n: m.version(n) for n in ('genesis','genesis-core','kiro-agent-sdk','genesis-appian-parser')})"

echo "== genesis app $(date -u +%FT%TZ)"
ruff check genesis; echo "ruff genesis exit=$?"
pytest -q -p no:warnings -ra --tb=long > /out/genesis-pytest.txt 2>&1
echo "pytest genesis exit=$?"
grep -E "^(FAILED|ERROR)" /out/genesis-pytest.txt
tail -n 1 /out/genesis-pytest.txt

echo "== genesis-core $(date -u +%FT%TZ)"
(cd packages/genesis-core && ruff check genesis_core && pytest -q -p no:warnings > /out/core.txt 2>&1; echo "core exit=$?"; tail -n 1 /out/core.txt)
echo "== kiro-agent-sdk $(date -u +%FT%TZ)"
(cd packages/kiro-agent-sdk && ruff check src tests && pytest -q > /out/sdk.txt 2>&1; echo "sdk exit=$?"; tail -n 1 /out/sdk.txt)
echo "== genesis-appian-parser $(date -u +%FT%TZ)"
(cd packages/genesis-appian-parser && ruff check . && pytest -q > /out/parser.txt 2>&1; echo "parser exit=$?"; grep -E "^(FAILED|ERROR)" /out/parser.txt; tail -n 1 /out/parser.txt)
echo "== done $(date -u +%FT%TZ)"
