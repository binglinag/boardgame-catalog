// 首页筛选栏：折叠态 / 展开态 / 带生效条件的折叠态
import { chromium } from "playwright";

const base = process.env.BASE ?? "http://localhost:3000";
const out = process.argv[2] ?? "../audit-shots/filter";

const browser = await chromium.launch({ channel: "chrome" });
const W = Number(process.env.W ?? 1440);
const ctx = await browser.newContext({
  viewport: { width: W, height: 1000 },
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
await page.goto(base, { waitUntil: "networkidle", timeout: 90000 });
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await page.waitForTimeout(1000);

const clip = { x: 0, y: 60, width: W, height: 460 };
await page.screenshot({ path: `${out}-collapsed.png`, clip });
console.log("collapsed 高度:", await page.evaluate(() => {
  const el = document.querySelector("button[aria-expanded]");
  return el ? Math.round(el.getBoundingClientRect().height) : -1;
}));

// 展开
await page.locator('button[aria-expanded]').first().click();
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}-expanded.png`, clip });

// 选一个状态，再收起，看摘要 chips
await page.locator('button[aria-pressed]').filter({ hasText: /^已收藏$/ }).first().click();
await page.waitForTimeout(300);
await page.locator('button[aria-expanded]').first().click();
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}-active.png`, clip });

const summary = await page.evaluate(() => {
  const btn = document.querySelector("button[aria-expanded]");
  const row = btn?.parentElement;
  return row ? row.innerText.replace(/\n+/g, " | ") : "";
});
console.log("折叠态顶栏文字:", summary);
console.log("卡片数:", await page.locator("a[href^='/']").count());

await browser.close();
