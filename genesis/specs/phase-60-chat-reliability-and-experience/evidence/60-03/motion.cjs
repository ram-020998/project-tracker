// 60-03: count live CSS animations in d-chat.html with Motion on vs reduced, and with the OS setting.
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const FILE = "file:///Users/ramaswamy.u/repo/project-tracker/genesis/dev-mockups/d-chat.html";
(async () => {
  const browser = await chromium.launch();
  for (const [label, motion, os] of [["Motion on", "on", "no-preference"], ["Motion reduced (control)", "reduced", "no-preference"], ["OS reduce, control on", "on", "reduce"]]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: os });
    await ctx.addInitScript(([m]) => {
      localStorage.setItem("gx-mock-v1", JSON.stringify({ theme: "light", palette: "indigo", brand: "indigo", font: "poppins", data: "busy" }));
      localStorage.setItem("gx-mock-d-chat-v1", JSON.stringify({ surface: "chat", state: "running", ends: "all", composer: "busy", motion: m }));
    }, [motion]);
    const page = await ctx.newPage();
    await page.goto(FILE, { waitUntil: "networkidle" });
    const counts = [];
    for (const at of [1500, 5000, 11000]) {
      await page.waitForTimeout(at - (counts.length ? [1500, 5000, 11000][counts.length - 1] : 0));
      counts.push(await page.evaluate(() => { const a = document.getAnimations().filter((x) => x.playState === "running"); return a.length + " (" + [...new Set(a.map((x) => x.animationName || x.transitionProperty || "?"))].join(",") + ")"; }));
    }
    // open a disclosure and the side panel path: a transition should not run when reduced
    await page.click("button[aria-expanded]:has-text('Thinking'), button[aria-expanded]:has-text('Thought')");
    const disclose = await page.evaluate(() => document.getAnimations().filter((x) => x.playState === "running" && x.transitionProperty).length);
    console.log(label, "→ running animations at 1.5 s / 5 s / 11 s:", counts.join(" | "), "· transitions after opening Thinking:", disclose);
    await ctx.close();
  }
  await browser.close();
})();
