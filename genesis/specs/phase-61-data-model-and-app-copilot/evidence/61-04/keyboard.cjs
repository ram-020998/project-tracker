// 61-04: keyboard-only paths, focus return, screen-reader names and the D3/D12 flows in f-copilot-drawer.html, plus
// axe-core (genesis/web's 4.9.1) on every state. Prints PASS/FAIL per check; writes /tmp/61-04/keyboard.json.
const fs = require("fs");
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/f-copilot-drawer.html";
const AXE = "/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/genesis/web/node_modules/axe-core/axe.min.js";
const results = []; const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " · " + JSON.stringify(detail) : ""}`); };
async function open(browser, { vw = 1440, vh = 900, state = "follow", host = "schedules", actions = "on", drawer = "open", theme = "light" } = {}) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh } });
  await ctx.addInitScript(([s, h, a, d, th]) => {
    if (sessionStorage.getItem("seeded")) return; sessionStorage.setItem("seeded", "1"); localStorage.clear();
    localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: th, palette: "indigo", brand: "indigo", font: "poppins", data: "busy" }));
    localStorage.setItem("gx-mock-f-copilot-v1", JSON.stringify({ host: h, width: "window", actions: a, state: s, motion: "reduced" }));
    localStorage.setItem("gx-mock-f-controls", "closed"); localStorage.setItem("gx-mock-f-copilot-open", d);
  }, [state, host, actions, drawer, theme]);
  const page = await ctx.newPage();
  await page.goto(FILE, { waitUntil: "networkidle" }); await page.waitForSelector("[data-drawer]", { timeout: 30000, state: "attached" }); await page.waitForTimeout(1200);
  return { ctx, page };
}
const active = (page) => page.evaluate(() => { const a = document.activeElement; return { tag: a.tagName, name: a.getAttribute("aria-label") || (a.innerText || "").trim().slice(0, 40), launcher: a.hasAttribute("data-launcher"), inDrawer: !!a.closest("[data-drawer]"), cx: a.dataset.cx || null }; });
const drawerOpen = (page) => page.evaluate(() => document.querySelector("[data-drawer]").dataset.open === "true");
(async () => {
  const browser = await chromium.launch();
  // 1. Docked: launcher → Enter opens with focus in the composer; Tab reaches every card button in order; Enter answers; focus lands on the decision.
  { const { ctx, page } = await open(browser, { drawer: "closed" });
    await page.focus("[data-launcher]"); const n = await page.getAttribute("[data-launcher]", "aria-label"); const tip = await page.getAttribute("[data-launcher]", "aria-describedby");
    check("launcher name and ⌘J tooltip", n.startsWith("Copilot") && tip === "launch-tip" && (await page.textContent("#launch-tip")).includes("⌘J"), { n });
    check("launcher says the drawer is closed", (await page.getAttribute("[data-launcher]", "aria-expanded")) === "false");
    await page.keyboard.press("Enter"); await page.waitForTimeout(200);
    const a = await active(page); check("Enter opens the docked drawer; focus in the composer", (await drawerOpen(page)) && a.tag === "TEXTAREA", a);
    check("drawer region is named Copilot", (await page.getAttribute("[data-drawer]", "aria-label")) === "Copilot");
    await page.focus('[data-drawer] header button[aria-label="New chat"]'); const order = [];
    for (let i = 0; i < 30; i++) { await page.keyboard.press("Tab"); const x = await active(page); order.push(x.name); if (x.name === "Allow once") break; }
    check("Tab reaches the card's Allow once", order.includes("Allow once"), order);
    await page.keyboard.press("Tab"); const b = await active(page); await page.keyboard.press("Tab"); const c = await active(page);
    check("button order: Allow once → Allow for this chat → Deny", b.name === "Allow for this chat" && c.name === "Deny", [b.name, c.name]);
    const desc = await page.evaluate(() => { const el = document.activeElement; const id = el.getAttribute("aria-describedby"); return id && document.getElementById(id).textContent; });
    check("card buttons are described by the card's summary", desc && desc.includes("Nightly sync"), desc);
    await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Enter"); await page.waitForTimeout(1300);
    const d = await active(page); const st = await page.getAttribute('[data-card-state]', "data-card-state");
    check("Enter on Allow once answers; focus moves to the decision line", st === "allowed_once" && d.cx === "acard-status", { st, d });
    check("the outcome appears", (await page.textContent('[data-cx="acard-outcome"]')).includes("Done"));
    await page.keyboard.press("Meta+j"); await page.waitForTimeout(200); const e = await active(page);
    check("⌘J closes; focus returns to the launcher", !(await drawerOpen(page)) && e.launcher, e);
    check("closed drawer is inert", await page.evaluate(() => document.querySelector("[data-drawer]").hasAttribute("inert")));
    await page.keyboard.press("Escape"); check("Esc does nothing on a closed docked drawer", !(await drawerOpen(page)));
    await ctx.close(); }
  // 2. Overlay at 1024: ⌘J opens; Tab is trapped in the drawer; Esc closes; focus back on the launcher; scrim click closes.
  { const { ctx, page } = await open(browser, { vw: 1024, vh: 768, drawer: "closed", state: "confirm", host: "datamodel" });
    await page.keyboard.press("Meta+j"); await page.waitForTimeout(200);
    check("overlay opens with ⌘J as a modal dialog named Copilot", (await drawerOpen(page)) && (await page.getAttribute("[data-drawer]", "role")) === "dialog" && (await page.getAttribute("[data-drawer]", "aria-modal")) === "true");
    const first = await active(page); check("on open, focus is in the composer, not on the always-confirm Allow", first.tag === "TEXTAREA", first);
    check("scrim shows", await page.isVisible("[data-scrim]"));
    let out = 0; for (let i = 0; i < 40; i++) { await page.keyboard.press("Tab"); if (!(await active(page)).inDrawer) out++; }
    check("Tab stays inside the overlay (40 presses)", out === 0, { out });
    await page.focus("[data-drawer] textarea"); await page.keyboard.press("Escape"); await page.waitForTimeout(200); const a = await active(page);
    check("Esc closes the overlay; focus on the launcher", !(await drawerOpen(page)) && a.launcher, a);
    await page.keyboard.press("Meta+j"); await page.waitForTimeout(200); await page.mouse.click(300, 400); await page.waitForTimeout(200);
    check("a scrim click closes the overlay", !(await drawerOpen(page)));
    await page.keyboard.press("Meta+j"); await page.waitForTimeout(200);
    await page.click('[data-drawer] button[aria-label="More"]'); await page.waitForTimeout(100); await page.keyboard.press("Escape"); await page.waitForTimeout(100);
    check("Esc closes the ⋯ menu first, not the drawer", await drawerOpen(page));
    await ctx.close(); }
  // 3. Always-confirm: no chat option, warning, buttons Allow/Deny; on load focus is in the composer, not the card.
  { const { ctx, page } = await open(browser, { state: "confirm", host: "datamodel" });
    const names = await page.$$eval('[data-card-state="pending"] [aria-label="Your answer"] button', (bs) => bs.map((b) => b.innerText.trim()));
    check("always-confirm buttons are exactly Allow, Deny", JSON.stringify(names) === '["Allow","Deny"]', names);
    check("always-confirm says This can't be undone.", (await page.textContent('[data-cx="acard-warn"]')).includes("This can't be undone."));
    const a = await active(page); check("nothing in the card is focused on arrival", a.tag === "TEXTAREA", a);
    await ctx.close(); }
  // 4. Never and read-only: no card at all.
  { const { ctx, page } = await open(browser, { state: "never" }); check("a never action shows no card", (await page.$$("[data-card-state]")).length === 0 && (await page.textContent("[data-drawer]")).includes("never lets the copilot")); await ctx.close(); }
  for (const s of ["follow", "confirm", "impl", "openfill"]) { const { ctx, page } = await open(browser, { state: s, host: s === "confirm" ? "datamodel" : s === "impl" ? "run" : "schedules", actions: "off" });
    check(`read-only (${s}): banner, no confirm/Open/Fill cards`, (await page.isVisible('[data-cx="ro-banner"]')) && (await page.$$('[data-card-state], [data-cx="ocard"], [data-cx="fcard"]')).length === 0); await ctx.close(); }
  // 5. Follow the person (D3): send on Schedules is stored; go to the Data model; the next message carries the new page.
  { const { ctx, page } = await open(browser, { state: "follow" });
    await page.fill("[data-drawer] textarea", "Which schedules run tonight?"); await page.keyboard.press("Enter"); await page.waitForTimeout(3500);
    await page.click("text=Mockup"); await page.click('[aria-label="Host page"] >> text=Data model'); await page.waitForTimeout(400);
    const line = await page.locator('[data-drawer] [data-cx="page-line"]').last().textContent();
    check("the page line above the composer follows to the Data model", line.includes("Data model") && line.includes("AS_GSS_RATING"), line);
    await page.fill("[data-drawer] textarea", "Which tables join to it?"); await page.keyboard.press("Enter"); await page.waitForTimeout(500);
    const lines = await page.$$eval('[data-turn="user"] [data-cx="page-line"]', (els) => els.map((e) => e.textContent));
    check("each sent message keeps its own page", lines.length === 3 && lines[0].includes("Schedules") && lines[1].includes("Schedules") && lines[2].includes("Data model"), lines);
    await page.click('[data-cx="sees-toggle"] >> nth=2'); await page.waitForTimeout(200);
    const sees = await page.textContent('[data-cx="sees"]'); check("What the copilot sees shows the stored description", sees.includes("app.data-model") && sees.includes("AS_GSS_RATING"), sees.slice(0, 120));
    await page.click('[data-cx="sees"] >> text=JSON'); const json = await page.textContent('[data-cx="sees"] pre');
    const parsed = JSON.parse(json); check("the JSON is a PageDescription v1", parsed.v === 1 && parsed.page_id === "app.data-model" && Array.isArray(parsed.selection) && parsed.rows.items.length <= 50 && json.length < 4096, { bytes: json.length });
    await ctx.close(); }
  // 6. Open and Fill-in (D12): nothing moves until clicked; Open goes to the Data model with the table selected; Fill opens the form.
  { const { ctx, page } = await open(browser, { state: "openfill" });
    check("Open card button names its target", !!(await page.$('button[aria-label="Open Data model · AS_GSS_RATING selected"]')));
    check("the page has not moved before a click", (await page.textContent("main h1")) === "Schedules");
    await page.click('button[aria-label="Open Data model · AS_GSS_RATING selected"]'); await page.waitForTimeout(300);
    check("Open moves to the Data model with AS_GSS_RATING selected", (await page.textContent("main h1")) === "Data model" && !!(await page.$('main button[aria-pressed="true"]:has-text("RATING")')));
    const fb = page.locator('button[aria-label="Open the form: add a secret for appian-dev"]'); await fb.focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(200);
    const f = await page.evaluate(() => ({ key: document.getElementById("fill-key").value, val: document.getElementById("fill-val").value, focus: document.activeElement.id }));
    check("Fill in opens the form: key filled, value empty and focused", f.key === "DEV_API_KEY" && f.val === "" && f.focus === "fill-val", f);
    await page.keyboard.press("Escape"); await page.waitForTimeout(200); const a = await active(page);
    check("Esc closes the form; focus back on Open the form; the drawer stays open", a.name.startsWith("Open the form") && (await drawerOpen(page)), a);
    await ctx.close(); }
  // 7. Background: close while running → spinning ring in the name; then the done dot; opening clears it.
  { const { ctx, page } = await open(browser, { state: "background", host: "run" });
    await page.click('button[aria-label="Close copilot (⌘J)"]'); await page.waitForTimeout(300);
    check("closed while running: the launcher says a reply is running", (await page.getAttribute("[data-launcher]", "aria-label")) === "Copilot, a reply is running" && !!(await page.$('[data-cx="dot-running"]')));
    await page.waitForTimeout(9000);
    check("when it ends: the done dot and name", (await page.getAttribute("[data-launcher]", "aria-label")) === "Copilot, a new reply" && !!(await page.$('[data-cx="dot-done"]')));
    await page.click("[data-launcher]"); await page.waitForTimeout(200); await page.click('button[aria-label="Close copilot (⌘J)"]'); await page.waitForTimeout(200);
    check("opening clears the dot", (await page.getAttribute("[data-launcher]", "aria-label")) === "Copilot");
    await ctx.close(); }
  { const { ctx, page } = await open(browser, { state: "follow" }); await page.click('button[aria-label="Close copilot (⌘J)"]'); await page.waitForTimeout(200);
    check("closed with a card waiting: the launcher says so", (await page.getAttribute("[data-launcher]", "aria-label")) === "Copilot, waiting for your answer"); await ctx.close(); }
  // 8. Audit sheet from ⋯; New chat; Open in Chat page hides the launcher; ⌘J does nothing there.
  { const { ctx, page } = await open(browser, { state: "follow" });
    await page.click('[data-drawer] button[aria-label="More"]'); await page.keyboard.press("ArrowDown").catch(() => {}); await page.click("text=Actions in this chat"); await page.waitForTimeout(200);
    check("⋯ → Actions in this chat opens the audit sheet with the pending row", (await page.textContent("#audit-t")) === "Actions in this chat" && (await page.textContent('[data-cx="audit-meta"]')).includes("Waiting for you"));
    await page.keyboard.press("Escape"); await page.waitForTimeout(200); check("Esc closes the sheet, not the drawer", !(await page.$("#audit-t")) && (await drawerOpen(page)));
    await page.click('button[aria-label="New chat"]'); await page.waitForTimeout(200);
    check("New chat empties the drawer and titles it New chat", (await page.textContent('[data-cx="hdr-title"]')) === "New chat" && (await page.$$('[data-turn]')).length === 0);
    await page.click('button[aria-label="Open in Chat page"]'); await page.waitForTimeout(300);
    check("Open in Chat page: on the Chat page, no launcher", !(await page.$("[data-launcher]")) && !(await drawerOpen(page)));
    await page.keyboard.press("Meta+j"); await page.waitForTimeout(200); check("⌘J does nothing on the Chat page", !(await drawerOpen(page)));
    await ctx.close(); }
  // 9. axe-core on every state (drawer open), both themes; and with the drawer closed.
  const STATES = { follow: "schedules", edit: "schedules", confirm: "datamodel", impl: "run", timeout: "schedules", never: "schedules", openfill: "schedules", background: "run", audit: "schedules", empty: "schedules" };
  const axeSrc = fs.readFileSync(AXE, "utf8"); const axeOut = {};
  for (const theme of ["light", "dark"]) for (const [s, h] of Object.entries(STATES)) for (const vw of [1440, 1024]) {
    const { ctx, page } = await open(browser, { state: s, host: h, theme, vw, vh: vw === 1024 ? 768 : 900 });
    await page.addScriptTag({ content: axeSrc });
    const r = await page.evaluate(async () => { const res = await axe.run(document.querySelector("[data-frame]"), { resultTypes: ["violations"] }); return res.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, where: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })); });
    axeOut[`${theme}/${vw}/${s}`] = r;
    check(`axe ${theme} ${vw} ${s}: no violations`, r.length === 0, r.length ? r.map((v) => `${v.id}(${v.n}) ${v.where.join(", ")}`) : undefined);
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync("/tmp/61-04/keyboard.json", JSON.stringify({ results, axe: axeOut }, null, 1));
  const f = results.filter((x) => !x.ok).length; console.log(f ? `\n${f} FAIL` : `\nALL PASS (${results.length} checks)`);
})();
