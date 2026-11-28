// A8 UI half + A9: system items show no Delete/Remove; user items do; apwt detail. On the copy (:8795) only.
const fs = require("fs");
const { open, BASE, OUT } = require("./pw.cjs");

(async () => {
  fs.mkdirSync(`${OUT}/a8`, { recursive: true });
  const { browser, page, errors } = await open({ width: 1440 });
  const out = {};
  const buttons = async () =>
    page.locator("main button").evaluateAll((bs) => bs.map((b) => (b.getAttribute("aria-label") || b.textContent || "").trim()).filter(Boolean));
  const shot = (n) => page.screenshot({ path: `${OUT}/a8/${n}.jpg`, type: "jpeg", quality: 60 });

  await page.goto(`${BASE}/catalog`, { waitUntil: "networkidle" });
  const wf = ["sync-application", "story-implementation", "agent-prompt", "hello-appian", "code-review", "probe-gam"];
  out.catalogRemove = {};
  for (const id of wf) out.catalogRemove[id] = await page.getByRole("button", { name: `Remove ${id}`, exact: true }).count();
  out.systemBadgesOnCatalog = await page.getByText("System", { exact: true }).count();
  await shot("catalog");

  for (const id of ["sync-application", "hello-appian"]) {
    await page.goto(`${BASE}/catalog/${id}`, { waitUntil: "networkidle" });
    out[`detail-${id}`] = (await buttons()).filter((b) => /remove|uninstall|delete/i.test(b));
    await shot(`detail-${id}`);
  }

  await page.goto(`${BASE}/catalog/skills`, { waitUntil: "networkidle" });
  out.skillRemove = {};
  for (const id of ["appian", "gam", "genesis-test-authoring", "appian-object-generation"])
    out.skillRemove[id] = await page.getByRole("button", { name: `Remove ${id}`, exact: true }).count();
  // The System badge's tooltip on the gam card names the declaring workflow (the 409's sentence).
  const tips = page.locator("main").getByText("System", { exact: true });
  out.skillTooltips = [];
  for (let i = 0; i < (await tips.count()); i++) {
    await tips.nth(i).hover();
    await page.waitForTimeout(600);
    const t = await page.locator('[role="tooltip"]').allTextContents();
    out.skillTooltips.push(t.join(" | ").trim());
    await page.mouse.move(0, 0);
    await page.waitForTimeout(200);
  }
  await shot("skills");

  for (const [n, path] of [["mcp-appian-dev", "/settings/mcp/appian-dev"], ["cli-erd-gen", "/settings/cli/erd-gen"], ["cli-apwt", "/settings/cli/apwt"]]) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    out[n] = { buttons: (await buttons()).filter((b) => /edit|delete|chromium/i.test(b)), text: (await page.locator("main").innerText()).slice(0, 1500) };
    await shot(n);
  }

  await page.goto(`${BASE}/catalog/agents`, { waitUntil: "networkidle" });
  out.agents = (await buttons()).filter((b) => /delete|remove|new agent/i.test(b));
  await shot("agents");

  await page.goto(`${BASE}/applications/_a-0000e5bc-4a9a-8000-9bbc-011c48011c48_930416?tab=testing&view=setup`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await shot("testing-setup");
  out.errors = errors;
  fs.writeFileSync(`${OUT}/a8/result.json`, JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, (k, v) => (k === "text" ? v.slice(0, 600) : v), 1));
  await browser.close();
})();
