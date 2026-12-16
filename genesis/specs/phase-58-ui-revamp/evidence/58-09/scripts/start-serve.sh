#!/usr/bin/env bash
# 58-09: the acceptance server on :8792 (reports :8892) over the store copy, genesis dev checkout (54b187fc).
# Collaboration master gate left unset (ADR-065): the copy never talks to the Hub. The fleet is not touched.
set -u
export GENESIS_STATE_DIR=/tmp/58-09/store
export GENESIS_ARTIFACTS_DIR=/tmp/58-09/store/artifacts
export GENESIS_REPORTS_PORT=8892
export GENESIS_API_BASE=http://127.0.0.1:8792
unset GENESIS_COLLAB_ENABLED
cd /tmp/58-09
nohup /Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis/.venv/bin/genesis serve --host 127.0.0.1 --port 8792 --reports-port 8892 > /tmp/58-09/serve.log 2>&1 &
echo "pid $!"
