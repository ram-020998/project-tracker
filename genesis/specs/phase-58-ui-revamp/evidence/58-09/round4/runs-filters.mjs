// 58-09 round 4 (A9, D30/D31): the Runs page's workflow dropdown and the panel's Views together, live on :8792 (GETs only).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const BASE = "http://127.0.0.1:8792";
const WF = "sync-application";
const api = async (q) => (await (await fetch(`${BASE}/api/runs?${q}&limit=1&offset=0`)).json()).total;
const counts = await (await fetch(`${BASE}/api/runs/counts`)).json();
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
const page = await ctx.newPage();
const reqs = [];
page.on("request", (r) => { if (/\/api\/runs\?/.test(r.url())) reqs.push(new URL(r.url()).searchParams.toString()); if (r.method() !== "GET") console.log("NON-GET", r.method(), r.url()); });
const panel = () => page.locator("aside, [data-context-panel]").filter({ has: page.getByRole("link", { name: /All runs/ }) }).first();
const subtitle = async () => (await page.locator("main p").first().innerText()).trim();
const views = async () => page.evaluate(() => [...document.querySelectorAll("a")].filter((a) => !a.closest("nav[aria-label=Sections]") && /^\/runs(\?|$)/.test(a.getAttribute("href") ?? ""))
  .map((a) => ({ label: a.textContent.trim(), href: a.getAttribute("href"), current: a.getAttribute("aria-current") === "page" })));
const log = (k, v) => console.log(k.padEnd(28), typeof v === "string" ? v : JSON.stringify(v));
const problems = [];
const expect = (ok, msg) => { if (!ok) problems.push(msg); };

await page.goto(`${BASE}/runs?status=failed`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
let v = await views();
log("1 /runs?status=failed", v.filter((x) => /Failed|All runs/.test(x.label)));
expect(v.find((x) => x.label.startsWith("Failed"))?.current, "Failed not current");
expect(v.find((x) => x.label.startsWith("Failed"))?.label.includes(String(counts.failed)), `Failed count != ${counts.failed}`);
log("  subtitle", await subtitle());

// D31: the dropdown
const dd = page.getByRole("button", { name: "Workflow filter" });
log("  dropdown", await dd.innerText());
expect((await dd.innerText()).includes("All workflows"), "dropdown not 'All workflows'");
expect(await page.locator("main select").count() === 0, "a native select on the page");
await dd.click();
const items = await page.getByRole("option").allInnerTexts();
log("  options", `${items.length}: ${items.slice(0, 4).join(" | ")} …`);
expect(items[0] === "All workflows", "first option not All workflows");
const label = items.find((t) => /sync application/i.test(t)) ?? items.find((t) => t.toLowerCase().includes("sync"));
await page.getByRole("option", { name: label, exact: true }).click();
await page.waitForTimeout(1200);
log("2 picked", `${label} → ${new URL(page.url()).search}`);
const want = await api(`status=failed&workflow=${WF}`);
expect(new URL(page.url()).searchParams.get("status") === "failed" && new URL(page.url()).searchParams.get("workflow") === WF, "URL lost a filter");
expect(reqs.some((q) => q.includes("status=failed") && q.includes(`workflow=${WF}`)), "no request with both filters");
log("  subtitle / API total", `${await subtitle()} / ${want}`);
expect((await subtitle()).startsWith(`${want} run`), "table total != API total");
v = await views();
log("  views (D30: no counts)", v.map((x) => `${x.label}${x.current ? "*" : ""} ${x.href}`));
expect(v.every((x) => !/\d/.test(x.label)), "a View shows a count while a workflow is set");
expect(v.every((x) => x.href.includes(`workflow=${WF}`)), "a View link drops the workflow");
expect(v.find((x) => x.label === "Failed")?.current, "Failed not current with a workflow");
expect(v.filter((x) => x.label.includes("By workflow")).length === 0 && !(await page.getByText("By workflow").count()), "By workflow rows present");

// a View click keeps the workflow
await page.getByRole("link", { name: "Done", exact: true }).click();
await page.waitForTimeout(1200);
const doneTotal = await api(`status=done&workflow=${WF}`);
log("3 Done clicked", `${new URL(page.url()).search} · ${await subtitle()} / API ${doneTotal}`);
expect(new URL(page.url()).searchParams.get("workflow") === WF && new URL(page.url()).searchParams.get("status") === "done", "Done dropped the workflow");
expect((await subtitle()).startsWith(`${doneTotal} run`), "Done total != API");
log("  dropdown", await page.getByRole("button", { name: "Workflow filter" }).innerText());

// All workflows clears only workflow; counts come back
await page.getByRole("button", { name: "Workflow filter" }).click();
await page.getByRole("option", { name: "All workflows", exact: true }).click();
await page.waitForTimeout(1500);
v = await views();
log("4 All workflows", `${new URL(page.url()).search} · ${await subtitle()}`);
expect(new URL(page.url()).search === "?status=done", "All workflows did not keep only status=done");
expect(v.find((x) => x.label.startsWith("Done"))?.label.includes(String(counts.done)), "Done count not back");
log("  views", v.map((x) => `${x.label}${x.current ? "*" : ""}`));

// back/forward restores the combination
await page.goBack(); await page.waitForTimeout(1000);
log("5 back", new URL(page.url()).search);
expect(new URL(page.url()).search === `?workflow=${WF}&status=done` || new URL(page.url()).search === `?status=done&workflow=${WF}`, "back did not restore");
await page.screenshot({ path: "/tmp/genesis-review/58-12-r4/runs-filters.png" });
console.log(problems.length ? `PROBLEMS:\n${problems.join("\n")}` : "no problems");
await browser.close();
