// 61-03 (rev 2): the keyboard-only path through the drawer (D14 (12)), with no mouse at all: "/" opens Tables and
// view with the search focused → type → ↓ into the list → Space picks a table → Enter opens a table (focus moves into
// its details, the canvas flies it clear of the drawer) → Focus by keyboard → Find path by keyboard (Enter picks, Enter
// finds) → Esc clears the path → Esc closes the drawer and focus returns to "Tables and view". Every focused element
// must show a visible ring. usage: node dm-keys.cjs [width]
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/e-data-model.html";
const width = +(process.argv[2] || 1440);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript(() => {
    localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: "light", palette: "indigo", brand: "indigo", font: "poppins", data: "busy" }));
    localStorage.setItem("gx-mock-e-dm-v1", JSON.stringify({ state: "ready", size: "gss", biz: "stale", motion: "reduced" }));
  });
  const p = await ctx.newPage();
  await p.goto(FILE, { waitUntil: "networkidle" });
  await p.waitForSelector(".react-flow__node-dmTable"); await p.waitForTimeout(800);
  const results = []; let fails = 0;
  const check = (name, ok, detail = "") => { results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " · " + detail : ""}`); if (!ok) fails++; };
  const active = () => p.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e);
    const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== "none");
    return { tag: e.tagName, role: e.getAttribute("role"), label: e.getAttribute("aria-label") || (e.textContent || "").trim().slice(0, 40), id: e.dataset.id || null, sel: e.getAttribute("aria-selected"), ring }; });
  await p.keyboard.press("/"); await p.waitForTimeout(200);
  let a = await active(); check("'/' opens Tables and view and focuses the search", a.tag === "INPUT" && /Search/.test(a.label));
  await p.keyboard.type("rating"); await p.waitForTimeout(200);
  await p.keyboard.press("ArrowDown"); a = await active(); check("↓ moves into the list", a.role === "option", a.id || ""); check("  the list item shows a focus ring", a.ring);
  await p.keyboard.press(" "); await p.waitForTimeout(100); a = await active(); check("Space picks the table (aria-selected)", a.sel === "true", a.id);
  check("  the picked bar offers “Show only these”", !!(await p.$("[data-cx=picked-bar] >> text=Show only these")));
  await p.keyboard.press("ArrowDown"); a = await active(); const target = a.id;
  await p.keyboard.press("Enter"); await p.waitForTimeout(600);
  const det = await p.evaluate(() => { const d = document.querySelector("[data-cx=detail-title]"); return d && d.textContent; });
  check("Enter opens the table's details in the drawer", det && det.replace(/\s/g, "") === target.split("|")[1], det);
  a = await active(); check("  focus moves into the details (All tables)", /Back to all tables/.test(a.label), a.label); check("  with a visible ring", a.ring);
  const clear = await p.evaluate((id) => { const n = document.querySelector(`.react-flow__node[data-id="${id}"]`); const d = document.querySelector("aside[aria-label='Table details']").getBoundingClientRect(); const c = document.querySelector("[data-probe=dm-canvas]").getBoundingClientRect(); if (!n) return null; const r = n.getBoundingClientRect(); const cx = r.left + r.width / 2; return { visible: cx > c.left && cx < d.left, cx: Math.round(cx), drawerLeft: Math.round(d.left) }; }, target);
  check("  the canvas flew the table clear of the drawer", clear && clear.visible, JSON.stringify(clear));
  await p.keyboard.press("Tab"); a = await active(); check("Tab → Close the panel", /Close the panel/.test(a.label), a.label);
  await p.keyboard.press("Tab"); a = await active(); check("Tab → Focus · 1 hop", /Focus · 1 hop/.test(a.label), a.label);
  await p.keyboard.press("Enter"); await p.waitForTimeout(1200);
  check("Enter on Focus shows the focus view", !!(await p.$("[data-cx=focus-banner]")));
  await p.keyboard.press("Tab"); await p.keyboard.press("Tab"); a = await active(); check("Tab → Find path from here", /Find path from here/.test(a.label), a.label);
  await p.keyboard.press("Enter"); await p.waitForTimeout(300);
  a = await active(); check("Find path opens with To focused", a.tag === "INPUT" && a.role === "combobox", a.label);
  await p.keyboard.type("AS_GAM_R_CITY"); await p.keyboard.press("Enter"); await p.waitForTimeout(100); await p.keyboard.press("Enter"); await p.waitForTimeout(600);
  a = await active();
  check("Enter picks, Enter finds: the Path panel shows", !!(await p.$("[data-cx=path-panel]")));
  check("  focus moves into the Path panel", /Clear the path/.test(a.label), a.label);
  await p.keyboard.press("Escape"); await p.waitForTimeout(250);
  a = await active(); check("Esc clears the path; focus goes to the search", !(await p.$("[data-cx=path-panel]")) && /Search/.test(a.label), a.label);
  await p.keyboard.press("Tab"); await p.waitForTimeout(100);
  await p.keyboard.press("Escape"); await p.waitForTimeout(250);
  a = await active();
  check("Esc closes the drawer", !(await p.$("aside[aria-label='Tables and view']")));
  check("  focus returns to “Tables and view”", /Tables and view/.test(a.label), a.label);
  console.log(`width ${width}\n` + results.join("\n") + `\n${fails ? fails + " FAIL" : "ALL PASS"}`);
  await b.close();
})();
