// 58-09: which element receives a click at the chat Send button's centre (read-only: nothing is clicked).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/Users/ramaswamy.u/repo-gitlab/ramaswamy.u/playwright-appian/node_modules/playwright");
const browser = await chromium.launch();
for (const width of [1024, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto("http://127.0.0.1:8792/chat/c-0b8d74d2caec", { waitUntil: "networkidle" });
  await page.getByRole("textbox", { name: "Message" }).fill("x");   // local text only; nothing is sent
  const r = await page.evaluate(() => {
    const send = document.querySelector('button[aria-label="Send"]');
    const b = send.getBoundingClientRect();
    const at = (x, y) => { const el = document.elementFromPoint(x, y); return el?.closest("button")?.getAttribute("aria-label") ?? el?.tagName; };
    return { send: [b.left, b.top, b.width, b.height], disabled: send.disabled, centre: at(b.left + b.width / 2, b.top + b.height / 2),
      top: at(b.left + b.width / 2, b.top + 4), bottom: at(b.left + b.width / 2, b.bottom - 3) };
  });
  console.log(width, JSON.stringify(r));
  await page.locator('button[aria-label="Send"]').screenshot({ path: `/tmp/genesis-review/58-09/live/bell/chat-send-${width}.png` });
  await page.screenshot({ path: `/tmp/genesis-review/58-09/live/bell/chat-send-full-${width}.png`, clip: { x: width - 260, y: 760, width: 260, height: 140 } });
  await page.close();
}
await browser.close();
