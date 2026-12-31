// 61-04: reduced motion stops everything. Counts running CSS animations and transitions (document.getAnimations())
// while a reply runs and while the drawer opens and closes, with Motion On, with the Reduced control, and with the OS
// setting (prefers-reduced-motion) and the control left On. Prints the counts; writes nothing.
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/f-copilot-drawer.html";
(async () => {
  const browser = await chromium.launch(); let bad = 0;
  for (const [label, motion, os] of [["Motion on", "on", "no-preference"], ["Reduced control", "reduced", "no-preference"], ["OS reduced, control on", "on", "reduce"]]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: os });
    await ctx.addInitScript(([m]) => { localStorage.setItem("gx-mock-f-copilot-v1", JSON.stringify({ host: "run", width: "window", actions: "on", state: "background", motion: m })); localStorage.setItem("gx-mock-f-controls", "closed"); localStorage.removeItem("gx-mock-f-copilot-open"); }, [motion]);
    const page = await ctx.newPage();
    await page.goto(FILE, { waitUntil: "networkidle" }); await page.waitForSelector("[data-drawer]", { state: "attached" });
    const count = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
    await page.waitForTimeout(1500); const during = await count();
    await page.click('button[aria-label="Close copilot (⌘J)"]'); await page.waitForTimeout(60); const closing = await count();
    await page.waitForTimeout(700); await page.click("[data-launcher]"); await page.waitForTimeout(60); const opening = await count();
    const quiet = motion === "reduced" || os === "reduce";
    if (quiet && during + closing + opening > 0) bad++;
    console.log(`${quiet ? (during + closing + opening ? "FAIL" : "PASS") : "INFO"} ${label}: running during the reply ${during}, closing ${closing}, opening ${opening}`);
    await ctx.close();
  }
  await browser.close(); console.log(bad ? "FAIL" : "ALL PASS");
})();
