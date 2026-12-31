// 61-03: WCAG contrast in e-data-model.html from the rendered colours, all 7 colour themes × Light/Dark (60-03's
// contrast.cjs method). Every background is composited over its ancestors (L-123: a tint is measured over what it sits
// on); the canvas lines are measured against the canvas and against a group's tint; the mini diagram's SVG text against
// its rects. Text needs 4.5:1; icons, lines, end marks and the focus ring 3:1 (WCAG 1.4.11). Faded (hover) elements are
// inactive by design and not measured. Writes /tmp/61-03/contrast.json and /tmp/61-03/contrast-table.md.
const fs = require("fs");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/e-data-model.html";
const THEMES = ["indigo", "appian", "ocean", "forest", "plum", "ember", "graphite"];
const T = (n) => `jdbc/Appian|${n}`;

function measureInPage() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 1;
  const g = cv.getContext("2d", { willReadFrequently: true });
  const rgba = (c) => { g.clearRect(0, 0, 1, 1); g.fillStyle = "#000"; g.fillStyle = c; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (top, base) => [0, 1, 2].map((i) => top[i] * top[3] + base[i] * (1 - top[3])).concat(1);
  const effBg = (el) => {
    const chain = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) chain.push(e);
    let bg = [255, 255, 255, 1];
    for (const e of chain.reverse()) { const cs = getComputedStyle(e); const c = rgba(cs.backgroundColor); if (c[3] > 0) bg = over(Object.assign(c, { 3: c[3] * (+cs.opacity || 1) }), bg); }
    return bg;
  };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // resolve a token through a real element (getPropertyValue can return an unparsed color-mix())
  const v = (n) => { const e = document.createElement("span"); e.style.color = `var(${n})`; document.body.append(e); const c = rgba(getComputedStyle(e).color); e.remove(); return c; };
  const out = []; const push = (label, kind, r) => out.push({ label, kind, r: +r.toFixed(2) });
  const pair = (label, el, kind, color) => { if (!el) return; const b = effBg(el); const f = over(rgba(color || getComputedStyle(el).color), b); push(label, kind, ratio(f, b)); };
  const q = (s) => document.querySelector(s); const qa = (s) => [...document.querySelectorAll(s)];
  // boxes: measured in the hovered (or first unfaded) box, never in a faded one
  const live = q(".react-flow__node-dmTable:not([style*='opacity: 0'])") && (qa(".react-flow__node-dmTable").find((n) => +getComputedStyle(n).opacity === 1) || q(".react-flow__node-dmTable"));
  const inBox = (s) => (live ? live.querySelector(s) : null);
  pair("box · table name", inBox("[data-cx=box-name]"), "text");
  const plainRow = live && [...live.querySelectorAll(".dm-row")].find((r) => getComputedStyle(r).backgroundColor === "rgba(0, 0, 0, 0)" && r.querySelector(".ct"));
  pair("box · column name", plainRow && plainRow.querySelector(".cn"), "text");
  pair("box · column type", plainRow && plainRow.querySelector(".ct"), "text");
  pair("box · +N more", inBox("[data-cx=row-more]"), "text");
  pair("box · PK key icon", inBox(".dm-row .k.pk"), "icon");
  pair("box · FK link icon", inBox(".dm-row .k.fk"), "icon");
  const hiRow = live && [...live.querySelectorAll(".dm-row")].find((r) => getComputedStyle(r).backgroundColor !== "rgba(0, 0, 0, 0)");
  if (hiRow) { pair("box · highlighted joining column · name", hiRow.querySelector(".cn"), "text"); pair("box · highlighted joining column · type", hiRow.querySelector(".ct"), "text"); }
  // the group stripe on a box (3:1 against the box) and group labels
  const box = q("[data-cx=box]"); if (box) { const st = rgba(getComputedStyle(box, "::before").backgroundColor); const b = effBg(box); push("box · group stripe vs box", "icon", ratio(over(st, b), b)); }
  // lines: stroke vs the canvas, and vs a group tint
  const canvasBg = effBg(q(".react-flow"));
  const grp = q("[data-cx=group]"); const tint = grp ? effBg(grp) : canvasBg;
  const edge = q(".react-flow__edge:not([style*='opacity']) .dm-e") || q(".dm-e");
  if (edge) { const s = rgba(getComputedStyle(edge).stroke); push("line (record/inferred) vs canvas", "icon", ratio(over(s, canvasBg), canvasBg)); push("line vs a group tint", "icon", ratio(over(s, tint), tint)); }
  const mk = q("#dm-many path"); if (mk) { const s = rgba(getComputedStyle(mk).stroke); push("end mark vs group tint", "icon", ratio(over(s, tint), tint)); }
  const hiEdge = qa(".dm-e").find((e) => getComputedStyle(e).strokeWidth === "2.25px");
  if (hiEdge) { const hi = rgba(getComputedStyle(hiEdge).stroke); push("highlighted line vs canvas", "icon", ratio(over(hi, canvasBg), canvasBg)); push("highlighted line vs group tint", "icon", ratio(over(hi, tint), tint)); }
  for (const gl of qa("[data-cx=group-label]")) { pair("group label · name", gl.querySelector("span"), "text"); pair("group label · count", gl.querySelector(".dm-gcount"), "text");
    const b = effBg(gl); const bd = rgba(getComputedStyle(gl).borderTopColor); }
  if (grp) { const bd = rgba(getComputedStyle(grp).borderTopColor); push("group border vs canvas (decorative)", "deco", ratio(over(bd, canvasBg), canvasBg)); }
  // chrome on the canvas
  pair("zoom readout", q("[data-cx=zoom-readout]"), "text");
  pair("legend", q("[data-cx=legend] button"), "text");
  pair("focus banner · name", q("[data-cx=focus-banner] span.mono"), "text");
  pair("focus banner · muted", q("[data-cx=focus-banner] span.text-fg-muted"), "text");
  pair("stale note · text", q("[data-cx=stale-note] span.text-fg"), "text");
  pair("stale note · icon", q("[data-cx=stale-note] svg"), "icon");
  pair("stale note · link", q("[data-cx=stale-note] a"), "text");
  pair("edge tooltip · join", q("[data-cx=edge-tip] .mono"), "text");
  pair("edge tooltip · badge", q("[data-cx=tip-badge]"), "text");
  // list (in the drawer)
  pair("list · table name", q("[data-cx=list-item] .mono"), "text");
  pair("list · meta", q("[data-cx=list-item] [data-cx=list-meta]"), "text");
  pair("list · selected name", q("[data-cx=list-item-on] .mono"), "text");
  pair("list · selected meta", q("[data-cx=list-item-on] [data-cx=list-meta]"), "text");
  const chk = q("[data-cx=check][aria-checked=false]"); if (chk) { const b = effBg(chk.parentElement); push("list · checkbox border (unticked)", "icon", ratio(over(rgba(getComputedStyle(chk).borderTopColor), b), b)); }
  const chk2 = q("[data-cx=check][aria-checked=true]"); if (chk2) { pair("list · checkbox tick (ticked)", chk2, "icon"); const b = effBg(chk2.parentElement); push("list · checkbox fill vs list (ticked)", "icon", ratio(over(rgba(getComputedStyle(chk2).backgroundColor), b), b)); }
  pair("list · picked bar", q("[data-cx=picked-bar] span"), "text");
  pair("list · search placeholder/text", q("[data-cx=search]"), "text");
  pair("toolbar · button", q("[data-cx=float-toolbar] button"), "text");
  pair("info tip · text", q("[data-cx=info-body] span"), "text");
  pair("info tip · muted", q("[data-cx=info-body] .text-fg-muted"), "text");
  pair("info button", q("[data-cx=info]"), "icon");
  pair("export · title", q("[data-cx=export] p"), "text");
  pair("export · note", q("[data-cx=export] .text-fg-subtle"), "text");
  // detail
  pair("detail · title", q("[data-cx=detail-title]"), "text");
  pair("detail · Object Wiki link", q("[data-cx=wiki-link]"), "text");
  pair("detail · column", q("[data-cx=cols] td .mono"), "text");
  pair("detail · type", q("[data-cx=cols] td.mono"), "text");
  pair("detail · PK icon", q("[data-cx=cols] .text-warning-on-subtle"), "icon");
  const fig = q("[data-cx=detail] figure");
  if (fig) {
    const figBg = effBg(fig); const s1 = over(v("--surface-1"), figBg);
    push("mini diagram · neighbour name", "text", ratio(over(v("--fg"), s1), s1));
    const ctr = over(v("--primary-subtle"), s1); push("mini diagram · table name", "text", ratio(over(v("--primary-on-subtle"), ctr), ctr));
    push("mini diagram · stub line", "icon", ratio(over(v("--fg-subtle"), figBg), figBg));
    pair("mini diagram · caption", fig.querySelector("figcaption"), "text");
  }
  // status, banners, empty states
  pair("kb changed note · text", q("[data-cx=banner-kb-changed]"), "text");
  pair("kb changed note · icon", q("[data-cx=banner-kb-changed] svg"), "icon");
  pair("banner failed · text", q("[data-cx=banner-failed] .text-fg"), "text");
  pair("banner failed · reason", q("[data-cx=banner-failed] .mono"), "text");
  for (const e of ["empty-not-built", "empty-partial", "empty-building", "empty-none"]) { pair(`${e} · title`, q(`[data-cx=${e}] h2`), "text"); pair(`${e} · body`, q(`[data-cx=${e}] h2 + div`), "text"); }
  // the focus ring (keyboard), measured on the search field
  const ring = v("--focus"); const sb = effBg(q("[data-cx=search]") || document.body); push("focus ring vs surface", "icon", ratio(over(ring, sb), sb));
  return out;
}

const drawer = async (p) => { if (!(await p.$("[data-cx=drawer-list]"))) { await p.click("#dm-tables-btn"); await p.waitForTimeout(250); } };
const SCENES = [
  ["zoom", {}, async (p) => { await p.evaluate((id) => { const a = window.__dmApi; const pos = a.layout.pos[id]; a.rf.setCenter(pos.x + 124, pos.y + 160, { zoom: 1, duration: 0 }); a.setZ(1); }, T("AS_GSS_RATING")); await p.waitForTimeout(400);
    await p.hover(`.react-flow__node[data-id="${T("AS_GSS_RATING")}"]`); await p.waitForTimeout(300); }],
  ["list", {}, async (p) => { await drawer(p); await p.click(`[data-list-item][data-id="${T("AS_GSS_CONSENSUS")}"] [role=checkbox]`); await p.hover("[data-cx=info]"); await p.waitForTimeout(250); }],
  ["listsel", {}, async (p) => { await drawer(p); await p.click(`[data-list-item][data-id="${T("AS_GSS_RATING")}"]`); await p.waitForTimeout(500); await p.click("text=All tables"); await p.waitForTimeout(300); }],
  ["detail", { width: 1920 }, async (p) => { await drawer(p); await p.click(`[data-list-item][data-id="${T("AS_GSS_RATING")}"]`); await p.waitForTimeout(800); await p.mouse.move(2, 2);
    const e = await p.$(".react-flow__edge .dm-ehit"); if (e) { const bb = await e.boundingBox(); if (bb) await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); } await p.waitForTimeout(250); }],
  ["overview", { biz: "stale" }, async (p) => { await drawer(p); await p.click("[role=tab]:has-text('Business entity')"); await p.waitForTimeout(1500); await p.click("#dm-tables-btn"); await p.waitForTimeout(300); }],
  ["focus", { width: 1920 }, async (p) => { await drawer(p); await p.click(`[data-list-item][data-id="${T("AS_GSS_EVALUATION")}"]`); await p.click("text=Focus · 1 hop"); await p.waitForTimeout(1500); }],
  ["export", {}, async (p) => { await p.click("text=Export PDF"); await p.waitForTimeout(250); }],
  ["prefix", {}, async (p) => { await drawer(p); await p.click("[role=tab]:has-text('Name prefix')"); await p.waitForTimeout(1500); await p.click("#dm-tables-btn"); await p.waitForTimeout(300); }],
  ["kb", { state: "kb_changed" }, null], ["failed", { state: "failed" }, null], ["notbuilt", { state: "not_built" }, null],
  ["partial", { state: "partial" }, null], ["building", { state: "building" }, null], ["none", { state: "none" }, null],
];
(async () => {
  fs.mkdirSync("/tmp/61-03", { recursive: true });
  const browser = await chromium.launch();
  const rows = {};
  for (const palette of THEMES) for (const theme of ["light", "dark"]) {
    for (const [name, o, act] of SCENES) {
      const ctx = await browser.newContext({ viewport: { width: o.width || 1440, height: 900 }, reducedMotion: "reduce" });
      await ctx.addInitScript(([pa, th, o]) => {
        localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: th, palette: pa, brand: "indigo", font: "poppins", data: "busy" }));
        localStorage.setItem("gx-mock-e-dm-v1", JSON.stringify({ state: o.state || "ready", size: "gss", biz: o.biz || "stale", motion: "reduced" }));
      }, [palette, theme, o]);
      const page = await ctx.newPage();
      await page.goto(FILE, { waitUntil: "networkidle" });
      await page.waitForSelector(".react-flow__node-dmTable, [data-cx^=empty], [data-cx=banner-failed]", { timeout: 60000 });
      await page.waitForTimeout(1000);
      if (act) await act(page);
      const res = await page.evaluate(measureInPage);
      for (const x of res) { rows[x.label] = rows[x.label] || { kind: x.kind, v: {} }; const k = `${palette}/${theme}`; rows[x.label].v[k] = Math.min(rows[x.label].v[k] || 99, x.r); }
      await ctx.close();
    }
    process.stdout.write(`${palette}/${theme} `);
  }
  await browser.close();
  fs.writeFileSync("/tmp/61-03/contrast.json", JSON.stringify(rows, null, 1));
  console.log("\n");
  const md = ["| Pair | Need | Light: lowest (theme) | Dark: lowest (theme) |", "|---|---|---|---|"];
  let fails = 0;
  for (const [label, { kind, v }] of Object.entries(rows)) {
    const need = kind === "icon" ? 3 : kind === "deco" ? 0 : 4.5;
    const low = (mode) => { let best = null; for (const p of THEMES) { const x = v[`${p}/${mode}`]; if (x != null && (!best || x < best[0])) best = [x, p]; } return best; };
    const L = low("light"), D = low("dark"); const min = Math.min(L ? L[0] : 99, D ? D[0] : 99);
    const ok = min >= need; if (!ok) fails++;
    const same = (mode) => THEMES.every((p) => v[`${p}/${mode}`] === v[`indigo/${mode}`]);
    md.push(`| ${label} | ${need ? need + ":1" : "decorative"} | ${L ? L[0] + (same("light") ? "" : ` (${L[1]})`) : "—"} | ${D ? D[0] + (same("dark") ? "" : ` (${D[1]})`) : "—"} |`);
    console.log(`${ok ? "PASS" : "FAIL"} ${label} [${kind} ≥${need}] min ${min}`);
  }
  fs.writeFileSync("/tmp/61-03/contrast-table.md", md.join("\n") + "\n");
  console.log(fails ? `${fails} FAIL` : "ALL PASS");
})();
