// 60-03: measure WCAG contrast in d-chat.html from the rendered colours, every theme × mode.
// Each background is composited over its ancestors (L-123: a tint is measured over the card it sits on).
const fs = require("fs");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/d-chat.html";
const THEMES = ["indigo", "appian", "ocean", "forest", "plum", "ember", "graphite"];
const SCENES = [
  ["finished", { surface: "chat", state: "finished" }, "diff"],
  ["ends", { surface: "chat", state: "ends", ends: "all" }, null],
  ["subagents", { surface: "resolve", state: "subagents" }, "toast"],
  ["stage", { surface: "stage", state: "composer", composer: "idle" }, null],
];

function measureInPage() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 1;
  const g = cv.getContext("2d", { willReadFrequently: true });
  const rgba = (c) => { g.clearRect(0, 0, 1, 1); g.fillStyle = "#000"; g.fillStyle = c; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (top, base) => [0, 1, 2].map((i) => top[i] * top[3] + base[i] * (1 - top[3])).concat(1);
  const effBg = (el) => {
    const chain = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) chain.push(e);
    let bg = [255, 255, 255, 1];
    for (const e of chain.reverse()) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) bg = over(c, bg); }
    return bg;
  };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const fg = (el) => { const c = rgba(getComputedStyle(el).color); return c; };
  const pair = (label, el, kind, bgEl) => { if (!el) return null; const b = effBg(bgEl || el); const f = over(fg(el), b); return { label, kind, r: +ratio(f, b).toFixed(2) }; };
  const surface2 = rgba(getComputedStyle(document.documentElement).getPropertyValue("--surface-2").trim());
  const out = [];
  const push = (x) => x && out.push(x);
  const first = (sel) => document.querySelector(sel);
  for (const st of ["done", "failed", "denied", "cancelled", "running"]) {
    const el = first(`[data-cx="tool-icon-${st}"]`);
    if (!el) continue;
    push(pair(`tool icon ${st} · on its row`, el, "icon"));
    out.push({ label: `tool icon ${st} · on row hover (surface-2)`, kind: "icon", r: +ratio(over(fg(el), surface2), surface2).toFixed(2) });
  }
  for (const st of ["failed", "denied", "cancelled"]) {
    const el = first(`[data-cx="tool-label-${st}"]`);
    if (!el) continue;
    push(pair(`tool label ${st} · on its row`, el, "text"));
    out.push({ label: `tool label ${st} · on row hover (surface-2)`, kind: "text", r: +ratio(over(fg(el), surface2), surface2).toFixed(2) });
  }
  for (const card of document.querySelectorAll('[data-cx^="card-"]:not([data-cx$="-icon"])')) {
    const n = card.dataset.cx.replace("card-", "");
    push(pair(`card ${n} · title`, card.querySelector("p"), "text"));
    push(pair(`card ${n} · body`, card.querySelector("div.mt-1"), "text"));
    push(pair(`card ${n} · meta`, card.querySelector("p.mt-1\\.5"), "text"));
    push(pair(`card ${n} · icon`, card.querySelector('[data-cx$="-icon"]'), "icon"));
    const b = effBg(card.parentElement); const edge = rgba(getComputedStyle(card).borderLeftColor);
    out.push({ label: `card ${n} · accent edge vs page`, kind: "icon", r: +ratio(over(edge, b), b).toFixed(2) });
  }
  const strip = first('[data-cx="resolve-strip"]');
  if (strip) { push(pair("resolve strip · text", strip.querySelector("p span"), "text")); push(pair("resolve strip · muted", strip.querySelector("p span.text-fg-muted"), "text")); }
  for (const t of ["badge-primary", "badge-success", "badge-warning", "badge-info", "badge-running", "badge-done"]) push(pair(`badge ${t.replace("badge-", "")}`, first(`[data-cx="${t}"]`), "text"));
  for (const t of ["tk-fn", "tk-var", "tk-str", "tk-num", "tk-kw", "tk-com", "tk-key"]) push(pair(`code ${t}`, first(`.${t}`), "text"));
  for (const t of ["diff-add", "diff-del"]) push(pair(`file chip ${t}`, first(`[data-cx="${t}"]`), "text"));
  for (const t of ["diff-row-add", "diff-row-del"]) { const row = first(`[data-cx="${t}"]`); if (row) { push(pair(`diff ${t} · marker`, row.querySelector("span"), "text")); push(pair(`diff ${t} · text`, row.querySelector("span:last-child"), "text")); } }
  push(pair("user bubble", first('[data-cx="user-bubble"]'), "text"));
  push(pair("sub-agent tile icon", first('[data-cx="sub-tile"]'), "icon"));
  push(pair("thinking body", first('[data-cx="thinking-body"]'), "text"));
  const toast = first('[data-cx="toast"]');
  if (toast) { push(pair("toast · title", toast.querySelector("p"), "text")); push(pair("toast · body", toast.querySelector("p + p"), "text")); push(pair("toast · action", toast.querySelector("button.text-primary-on-subtle"), "text")); }
  return out;
}

(async () => {
  const browser = await chromium.launch();
  const rows = {};
  for (const palette of THEMES) for (const theme of ["light", "dark"]) {
    for (const [name, d, extra] of SCENES) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      await ctx.addInitScript(([p, th, dd]) => {
        localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: th, palette: p, brand: "indigo", font: "poppins", data: "busy" }));
        localStorage.setItem("gx-mock-d-chat-v1", JSON.stringify(Object.assign({ ends: "all", composer: "busy", motion: "reduced" }, dd)));
        localStorage.setItem("gx-mock-d-controls", "open");
      }, [palette, theme, d]);
      const page = await ctx.newPage();
      await page.goto(FILE, { waitUntil: "networkidle" });
      await page.waitForTimeout(2500);
      if (extra === "diff") { await page.click("button:has-text('technical-design.html') >> nth=-1"); await page.waitForTimeout(400); }
      if (extra === "toast") { await page.click("text=Toast: finished elsewhere"); await page.waitForTimeout(600); }
      const res = await page.evaluate(measureInPage);
      for (const x of res) { const k = x.label; rows[k] = rows[k] || { kind: x.kind, v: {} }; const key = `${palette}/${theme}`; rows[k].v[key] = Math.min(rows[k].v[key] || 99, x.r); }
      await ctx.close();
    }
    process.stdout.write(`${palette}/${theme} `);
  }
  await browser.close();
  fs.writeFileSync("/tmp/60-03/contrast.json", JSON.stringify(rows, null, 1));
  console.log("\n");
  const keys = THEMES.flatMap((p) => ["light", "dark"].map((t) => `${p}/${t}`));
  for (const [label, { kind, v }] of Object.entries(rows)) {
    const vals = keys.map((k) => v[k]).filter((x) => x != null);
    const min = Math.min(...vals); const need = kind === "icon" ? 3 : 4.5;
    console.log(`${min >= need ? "PASS" : "FAIL"} ${label} [${kind} ≥${need}] min ${min} · ${keys.map((k) => v[k]).join(" ")}`);
  }
})();
