// 58-09 live page probe on the acceptance server (:8792, the store copy /tmp/58-09/store). Read-only: it only opens
// pages (GET) and presses no button that writes. Per page: one h1 and no "Not found", no sideways page scroll, axe-core
// serious/critical violations, and a secrets scan of the rendered HTML (every secrets.json value of 8+ characters;
// only key names are printed, never a value). Old URL forms (D13) and backend-built links (needs-you, notifications,
// search) are opened and their landing h1 recorded.
// Usage: node /tmp/58-09/live-pages.mjs [--out dir] [--width 1280] [--palette indigo] [--mode light]
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const AXE = fs.readFileSync("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis/web/node_modules/axe-core/axe.min.js", "utf8");
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith("--") ? [...a, [v.slice(2), all[i + 1]]] : a), []));
const OUT = args.out ?? "/tmp/genesis-review/58-09/live/pages";
const WIDTH = Number(args.width ?? 1280);
const PALETTE = args.palette ?? "indigo";
const MODE = args.mode ?? "light";
const BASE = "http://127.0.0.1:8792";
const APP = "_a-0000e5bc-4a9a-8000-9bbc-011c48011c48_930416";
fs.mkdirSync(OUT, { recursive: true });

// secrets: values only in memory, never printed
const secretsRaw = JSON.parse(fs.readFileSync("/tmp/58-09/store/secrets.json", "utf8"));
const secrets = [];
(function walk(o, p) {
  // an e-mail address is not a secret here: jira/JIRA_EMAIL is the user's Kiro e-mail, which the rail avatar's tooltip
  // shows by design (D16); the 1280 run's only hit was that key on every page
  if (typeof o === "string") { if (o.length >= 8 && !/EMAIL$/i.test(p)) secrets.push([p, o]); return; }
  if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) walk(v, p ? `${p}.${k}` : k);
})(secretsRaw, "");

const api = async (p) => (await fetch(BASE + "/api" + p)).json();

const SECTIONS = ["overview", "business-map", "object-wiki", "features", "library", "regression", "executions",
  "test-impact", "setup", "syncs", "releases", "business-artifacts"];
const SETTINGS = ["appearance", "kiro", "storage", "copilot", "updates", "mcp", "cli", "gitlab", "environments", "collaboration"];
const pages = [
  ["home", "/applications"], ["root", "/"],
  ["runs", "/runs"], ["runs-failed", "/runs?status=failed"], ["run-detail", "/runs/r-fa4ef03797bf"],
  ["schedules", "/schedules"], ["schedule-detail", "/schedules/1"], ["schedule-new", "/schedules/new"],
  ["catalog", "/catalog"], ["catalog-skills", "/catalog/skills"], ["catalog-agents", "/catalog/agents"],
  ["boards", "/workbench"], ["board", `/workbench/${APP}`],
  ["chat", "/chat"], ["chat-session", "/chat/c-0b8d74d2caec"],
  ["documents", "/documents"], ["document", "/documents/1"], ["memory", "/memory"],
  ...SETTINGS.map((s) => [`settings-${s}`, `/settings/${s}`]),
  ...SECTIONS.map((s) => [`app-${s}`, `/applications/${APP}?tab=${s}`]),
  ["app-flow-map", `/applications/${APP}/testing/flow-map`],
  ["feature", `/applications/${APP}/features/6`],
  ["scenario", `/applications/${APP}/test-scenarios/TS-000001`],
  ["execution", `/applications/${APP}/testing/executions/TE-000022`],
  ["capture", `/applications/${APP}/testing/captures/9`],
  // old URL forms (D13)
  ["old-settings-general", "/settings/general"], ["old-settings-mcp-item", "/settings/mcp/appian-dev"],
  ["old-settings-cli-item", "/settings/cli/apwt"], ["old-settings", "/settings"],
  ["old-app-default", `/applications/${APP}`], ["old-testing", `/applications/${APP}?tab=testing`],
  ...["library", "regression", "executions", "setup"].map((v) => [`old-testing-${v}`, `/applications/${APP}?tab=testing&view=${v}`]),
  ["old-wiki", `/applications/${APP}/wiki`],
];

// backend-built links
const extra = [];
for (const it of (await api("/needs-you")).items ?? []) extra.push([`needs-you:${it.kind}`, it.link]);
const notes = await api("/notifications");
for (const n of (Array.isArray(notes) ? notes : notes.items ?? notes.notifications ?? [])) if (n.link) extra.push([`notification:${n.kind}`, n.link]);
for (const q of ["Evaluation", "AS GSS", "Leave"]) {
  const s = await api(`/search?q=${encodeURIComponent(q)}`);
  for (const h of (s.results ?? s.items ?? s.hits ?? (Array.isArray(s) ? s : [])).slice(0, 4)) if (h.url) extra.push([`search:${q}:${h.kind ?? h.type ?? ""}`, h.url]);
}
const pre = await api("/system/preflight").catch(() => null);
for (const c of (pre?.checks ?? pre?.items ?? [])) if (c.fix_href ?? c.href ?? c.fix) extra.push([`preflight:${c.id ?? c.key}`, c.fix_href ?? c.href ?? c.fix]);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 900 } });
await ctx.addInitScript(([palette, mode]) => {
  localStorage.setItem("genesis.palette", palette);
  localStorage.setItem("genesis.theme", mode);
}, [PALETTE, MODE]);
const results = [];
for (const [name, url] of [...pages, ...extra]) {
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
  const bad = [];
  page.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 400) bad.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  let r = { name, url };
  try {
    await page.goto(BASE + url, { waitUntil: "networkidle", timeout: 45000 });
    await page.waitForTimeout(800);
    r.final = new URL(page.url()).pathname + new URL(page.url()).search;
    r.h1 = await page.$$eval("h1", (hs) => hs.map((h) => h.textContent.trim()));
    r.notFound = r.h1.some((t) => /not found/i.test(t));
    r.hscroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    r.current = await page.$$eval("[aria-current=page]", (as) => as.map((a) => a.textContent.trim().slice(0, 40)));
    await page.addScriptTag({ content: AXE });
    const axe = await page.evaluate(async () => {
      const res = await window.axe.run(document, { resultTypes: ["violations"] });
      return res.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, first: v.nodes[0]?.target?.join(" ") }));
    });
    r.axe = axe;
    const html = await page.content();
    r.secret_hits = secrets.filter(([, v]) => html.includes(v)).map(([k]) => k);
    r.api_errors = [...new Set(bad)];
    r.page_errors = errors;
    await page.screenshot({ path: path.join(OUT, `${name.replace(/[^a-z0-9_-]+/gi, "_")}.png`) });
  } catch (e) {
    r.error = String(e.message).slice(0, 300);
  }
  results.push(r);
  await page.close();
}
await browser.close();
fs.writeFileSync(path.join(OUT, "result.json"), JSON.stringify({ width: WIDTH, palette: PALETTE, mode: MODE, secrets_checked: secrets.length, results }, null, 1));
let problems = 0;
for (const r of results) {
  const p = [];
  if (r.error) p.push(`error ${r.error}`);
  if (r.h1 && r.h1.length !== 1) p.push(`h1 ×${r.h1.length} ${JSON.stringify(r.h1)}`);
  if (r.notFound) p.push("NOT FOUND");
  if (r.hscroll) p.push("page scrolls sideways");
  if (r.axe?.length) p.push(`axe ${r.axe.map((a) => `${a.id}(${a.impact},${a.n}: ${a.first})`).join("; ")}`);
  if (r.secret_hits?.length) p.push(`SECRET VALUE RENDERED: ${r.secret_hits.join(", ")}`);
  if (r.api_errors?.length) p.push(`api ${r.api_errors.join(", ")}`);
  if (r.page_errors?.length) p.push(`js ${r.page_errors.join(" | ")}`);
  console.log(`${p.length ? "✗" : "✓"} ${r.name.padEnd(28)} ${r.url.padEnd(60).slice(0, 60)} → ${(r.h1 ?? []).join(" | ").slice(0, 40)}${p.length ? "\n    " + p.join("\n    ") : ""}`);
  problems += p.length ? 1 : 0;
}
console.log(`${results.length} pages, ${problems} with problems, ${secrets.length} secret values checked`);
