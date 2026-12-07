// 实测：编辑页填「我的评分」→ 保存 → 回读 Notion 确认写入
// 密码从 ADMIN_PASSWORD 读
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { Client } from "@notionhq/client";

const env = {};
for (const line of readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
}

const pageId = process.argv[2] ?? "40433dec-9dbe-80b6-bb10-dd4662fd81f2";
const value = process.argv[3] ?? "8.5";
const pw = env.ADMIN_PASSWORD;

const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1200 }, locale: "zh-CN" });
const page = await ctx.newPage();
page.on("console", (m) => {
  if (m.type() === "error") console.log("[console.error]", m.text());
});
await page.goto(`http://localhost:3000/${pageId}/edit`, { waitUntil: "networkidle", timeout: 90000 });
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await page.waitForTimeout(800);

await page.locator('input[type="password"]').first().fill(pw);
await page.waitForTimeout(300);

// 「我的评分」是第一个 placeholder 为 "0 - 10" 的输入框
const myRating = page.locator('input[placeholder="0 - 10"]').first();
await myRating.fill(value);
await page.waitForTimeout(300);

await page.locator('button:has-text("保存到 Notion")').first().click();
await page.waitForTimeout(3500);

const banner = await page.evaluate(() => {
  const el = document.querySelector('[class*="text-accent"], [role="status"]');
  return document.body.innerText.slice(0, 200).replace(/\n+/g, " | ");
});
console.log("页面提示区:", banner.slice(0, 120));

// 回读 Notion
const notion = new Client({ auth: env.NOTION_API_KEY });
const p = await notion.pages.retrieve({ page_id: pageId });
const got = p.properties["我的评分"]?.number;
console.log(`Notion 里的「我的评分」= ${got} （期望 ${value}）`);

await browser.close();
