#!/usr/bin/env bash
exec > /out/apwt-rerun.txt 2>&1
cd /src/playwright-appian
for i in 1 2 3; do
  echo "== rerun $i $(date -u +%FT%TZ)"
  xvfb-run --auto-servernum npx vitest run tests/cli/agent-observe.test.ts tests/cli/record-route.test.ts 2>&1 | grep -E "Test Files|Tests |FAIL|timed out" | head -6
done
