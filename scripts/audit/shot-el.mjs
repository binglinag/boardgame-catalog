// 截取页面中某个区块（按可见文字定位到最近的 section/div 容器）
// 用法: node scripts/audit/shot-el.mjs <url> <包含的文字> <out> [w] [h]
import { chromium } from "playwright";

const url = process.argv[2];
const text = process.argv[3];
const out = process.argv[4] ?? "../audit-shots/el.png";
const width = Number(process.argv[5] ?? 1440);
const height = Number(process.argv[6] ?? 1000);

const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: Number(process.env.SCALE ?? 2),
  locale: "zh-CN",
});
if (process.env.SKIN) {
  await ctx.addInitScript((s) => {
    localStorage.setItem("skin", s);
    document.documentElement.dataset.skin = s;
  }, process.env.SKIN);
}

const page = await ctx.newPage();
page.on("console", (m) => {
  if (m.type() === "error") console.log("[console.error]", m.text());
});
await page.goto(url, { waitUntil: "networkidle", timeout: 90000 });
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await page.waitForTimeout(800);

const target = page.locator(`text=${text}`).first();
await target.scrollIntoViewIfNeeded();
await page.waitForTimeout(300);

// 往上找最近的区块容器（section 或带圆角边框的卡片）
const box = await target.evaluate((el) => {
  let node = el;
  for (let i = 0; i < 6 && node; i++) {
    if (node.tagName === "SECTION" || node.className?.toString?.().includes("rounded-lg")) break;
    node = node.parentElement;
  }
  const r = (node ?? el).getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height };
});
await page.screenshot({
  path: out,
  clip: { x: Math.max(0, box.x - 4), y: Math.max(0, box.y - 4), width: box.width + 8, height: box.height + 8 },
});
console.log("saved:", out, JSON.stringify(box));
await browser.close();
