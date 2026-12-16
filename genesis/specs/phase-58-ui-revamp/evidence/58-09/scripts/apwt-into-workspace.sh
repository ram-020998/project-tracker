#!/usr/bin/env bash
# 58-09 A15: put the proof apwt 0.4.0 (554ac7b) into the COPY's test workspace and commit it there (local repo, no
# remote), as part 6 did with 4a8d582. Never press "Update testing runtime" afterwards (57-20 §9).
set -euo pipefail
exec > /tmp/58-09/apwt-into-workspace.log 2>&1
W=/tmp/58-09/store/testing/apps/_a-0000e5bc-4a9a-8000-9bbc-011c48011c48_930416
cd "$W"
git status --short | head
cp -f /tmp/58-09/playwright-appian-0.4.0.tgz vendor/playwright-appian-0.4.0.tgz
shasum vendor/playwright-appian-0.4.0.tgz
npm install --no-audit --no-fund > /tmp/58-09/apwt-into-workspace-npm.log 2>&1
npx --no-install apwt --version
grep -c "upload_only_in_scope\|instructions" node_modules/playwright-appian/dist/recorder/*.js | head -5
git add vendor/playwright-appian-0.4.0.tgz package-lock.json
git -c user.name=Genesis -c user.email=genesis@local -c commit.gpgsign=false commit -q -m "Proof-only playwright-appian 0.4.0 from 554ac7b (58-09 A15 / 57-12 part 7; never committed to genesis)"
git log --oneline -1
git status --short | head
