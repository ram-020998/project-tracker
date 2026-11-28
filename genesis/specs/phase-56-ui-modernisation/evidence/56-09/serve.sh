#!/usr/bin/env bash
# 56-09 §3: the release candidate (genesis 0ccfac00, the clean editable dev venv) on the COPY of the Genesis home.
# Never the fleet's state, port or API base: the Resolve MCP and the copilot talk to GENESIS_API_BASE.
export GENESIS_STATE_DIR=/tmp/gr-56-09/state
export GENESIS_ARTIFACTS_DIR=/tmp/gr-56-09/runs
export GENESIS_API_BASE=http://127.0.0.1:8795
unset GENESIS_COLLAB_ENABLED GENESIS_COLLAB_PROVIDER GENESIS_COLLAB_HUB_APP_UUID GENESIS_COLLAB_HUB_URL
exec /Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis/.venv/bin/genesis serve --host 127.0.0.1 --port 8795
