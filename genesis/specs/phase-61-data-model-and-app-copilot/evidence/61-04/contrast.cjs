// 61-04: WCAG contrast of every new element in f-copilot-drawer.html, from the rendered colours, in all 7 colour themes
// × Light/Dark (60-03's method: each background composited over its ancestors, L-123). Marked elements carry
// data-cx (and data-kind: text 4.5:1 by default; icon, fill, edge, edgecolor 3:1, WCAG 1.4.11). Every button in the
// drawer is measured too, and the resize line while focused. Writes /tmp/61-04/contrast.json and prints PASS/FAIL.
const fs = require("fs");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/f-copilot-drawer.html";
const THEMES = ["indigo", "appian", "ocean", "forest", "plum", "ember", "graphite"];
// Revision 2: the drawer look to measure (node contrast.cjs <page|raised|tinted|floating>); results go to contrast-<look>.json.
const LOOK = process.argv[2] || "raised";
// [name, state, host, actions, action-after-load]
const SCENES = [
  ["follow", "follow", "schedules", "on", "sees"], ["confirm", "confirm", "datamodel", "on", null], ["impl", "impl", "run", "on", null],
  ["audit-sheet", "audit", "schedules", "on", null], ["audit-cards", "audit", "schedules", "on", "esc"], ["openfill", "openfill", "schedules", "on", "tip"],
  ["readonly", "follow", "schedules", "off", "rz"], ["wait-dot", "follow", "schedules", "on", "close"], ["run-dot", "background", "run", "on", "close-run"],
];
function measureInPage() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 1;
  const g = cv.getContext("2d", { willReadFrequently: true });
  const rgba = (c) => { g.clearRect(0, 0, 1, 1); g.fillStyle = "#000"; g.fillStyle = c; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (top, base) => [0, 1, 2].map((i) => top[i] * top[3] + base[i] * (1 - top[3])).concat(1);
  const effBg = (el) => { const chain = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) chain.push(e); let bg = [255, 255, 255, 1]; for (const e of chain.reverse()) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) bg = over(c, bg); } return bg; };
  // Glass (rev 3): what shows through the panel is not an ancestor, so composite the panel over each backdrop it can
  // have and keep the worst: the page colour, the docked glow (26 % brand over the page) and the page under the scrim.
  const tok = (v) => { const d = document.createElement("div"); d.style.background = `var(${v})`; document.body.appendChild(d); const c = rgba(getComputedStyle(d).backgroundColor); d.remove(); return c; };
  const pageBg = tok("--bg"); const prim = tok("--primary");
  const BASES = [pageBg, [0, 1, 2].map((i) => prim[i] * 0.26 + pageBg[i] * 0.74).concat(1), over(tok("--scrim"), pageBg)];
  const bgsOf = (el) => {
    const panel = el.closest("[data-glass]");
    if (!panel) return [effBg(el)];
    const chain = []; for (let e = el; e; e = e.parentElement) { chain.push(e); if (e === panel) break; }
    return BASES.map((b) => { let bg = b; for (const e of chain.slice().reverse()) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) bg = over(c, bg); } return bg; });
  };
  const worst = (fgOf, el) => Math.min(...bgsOf(el).map((b) => ratio(over(fgOf(el), b), b)));
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const out = [];
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
  for (const el of document.querySelectorAll("[data-cx]")) {
    if (!vis(el)) continue;
    const kind = el.dataset.kind || "text"; const label = el.dataset.cx;
    if (["fcard", "ocard", "sees", "toast", "working", "rz", "rz-line"].includes(label)) continue;
    let r;
    const cs = getComputedStyle(el);
    if (kind === "fill") r = worst(() => rgba(cs.backgroundColor), el.parentElement);
    else if (kind === "edge") r = worst(() => rgba(cs.borderLeftColor), el.parentElement);
    else if (kind === "edgecolor") r = worst(() => rgba(cs.borderRightColor), el.parentElement);
    else r = worst(() => rgba(cs.color), el);
    out.push({ label, kind: kind === "text" ? "text" : "icon", r: +r.toFixed(2) });
  }
  for (const el of document.querySelectorAll("[data-drawer] button")) {
    if (!vis(el) || el.closest("[inert]")) continue;
    const txt = (el.innerText || "").trim().split("\n")[0].slice(0, 24) || el.getAttribute("aria-label") || "?";
    out.push({ label: "button · " + txt, kind: (el.innerText || "").trim() ? "text" : "icon", r: +worst(() => rgba(getComputedStyle(el).color), el).toFixed(2) });
  }
  const line = document.querySelector('[data-cx="rz-line"]');
  if (line && document.activeElement && document.activeElement.dataset.cx === "rz") { const b = effBg(line.closest("aside")); out.push({ label: "resize line (focused)", kind: "icon", r: +ratio(over(rgba(getComputedStyle(line).backgroundColor), b), b).toFixed(2) }); }
  return out;
}
(async () => {
  fs.mkdirSync("/tmp/61-04", { recursive: true });
  const browser = await chromium.launch();
  const rows = {};
  for (const palette of THEMES) for (const theme of ["light", "dark"]) {
    for (const [name, state, host, actions, act] of SCENES) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      await ctx.addInitScript(([p, th, s, h, a, lk]) => {
        localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: th, palette: p, brand: "indigo", font: "poppins", data: "busy" }));
        localStorage.setItem("gx-mock-f-copilot-v1", JSON.stringify({ host: h, width: "window", actions: a, state: s, motion: "reduced", look: lk }));
        localStorage.setItem("gx-mock-f-controls", "closed"); localStorage.removeItem("gx-mock-f-copilot-open"); localStorage.removeItem("gx-mock-f-copilot-width");
      }, [palette, theme, state, host, actions, LOOK]);
      const page = await ctx.newPage();
      await page.goto(FILE, { waitUntil: "networkidle" });
      await page.waitForSelector("[data-drawer]", { timeout: 30000 });
      await page.waitForTimeout(1500);
      if (act === "sees") { await page.click('[data-cx="sees-toggle"] >> nth=0'); await page.waitForTimeout(200); }
      if (act === "esc") { await page.keyboard.press("Escape"); await page.waitForTimeout(200); }
      if (act === "tip") { await page.focus("[data-launcher]"); await page.waitForTimeout(200); }
      if (act === "rz") { await page.focus('[data-cx="rz"]'); await page.waitForTimeout(200); }
      if (act === "close") { await page.click('button[aria-label="Close copilot (⌘J)"]'); await page.waitForTimeout(300); }
      let res = await page.evaluate(measureInPage);
      if (act === "close-run") {
        await page.click('button[aria-label="Close copilot (⌘J)"]'); await page.waitForTimeout(800);
        res = res.concat(await page.evaluate(measureInPage));
        await page.waitForTimeout(9000);
        res = res.concat(await page.evaluate(measureInPage));
      }
      for (const x of res) { const k = x.label; rows[k] = rows[k] || { kind: x.kind, v: {} }; const key = `${palette}/${theme}`; rows[k].v[key] = Math.min(rows[k].v[key] || 99, x.r); }
      await ctx.close();
    }
    process.stdout.write(`${palette}/${theme} `);
  }
  await browser.close();
  fs.writeFileSync(`/tmp/61-04/contrast-${LOOK}.json`, JSON.stringify(rows, null, 1));
  console.log("\n");
  const keys = THEMES.flatMap((p) => ["light", "dark"].map((t) => `${p}/${t}`));
  let fails = 0;
  for (const [label, { kind, v }] of Object.entries(rows).sort()) {
    const need = kind === "icon" ? 3 : 4.5;
    const lo = (mode) => { const vals = keys.filter((k) => k.endsWith(mode) && v[k] != null).map((k) => [v[k], k.split("/")[0]]); if (!vals.length) return "—"; vals.sort((a, b) => a[0] - b[0]); return `${vals[0][0]} (${vals[0][1]})`; };
    const min = Math.min(...keys.map((k) => v[k]).filter((x) => x != null));
    if (min < need) fails++;
    console.log(`${min >= need ? "PASS" : "FAIL"} | ${label} | ${kind} ≥${need} | light ${lo("light")} | dark ${lo("dark")}`);
  }
  console.log(fails ? `\n${fails} FAIL` : "\nALL PASS");
})();
