// 实测「相关图片」多图上传：填密码 → 选图 → 等缩略图出现 → 截图
// 密码从环境变量 ADMIN_PASSWORD 读（不要写死在脚本里）
import { chromium } from "playwright";

const url = process.argv[2] ?? "http://localhost:3000/40433dec-9dbe-8041-a9c2-c6bbf8fc9b4b/edit";
const out = process.argv[3] ?? "../audit-shots/gallery-upload.png";
const pw = process.env.ADMIN_PASSWORD;
const files = (process.env.FILES ?? "../audit-shots/181-header-default.png,../audit-shots/190-want-to-play.png")
  .split(",")
  .map((s) => s.trim());

if (!pw) {
  console.log("缺少 ADMIN_PASSWORD，跳过");
  process.exit(1);
}

const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2, locale: "zh-CN" });
const page = await ctx.newPage();
page.on("console", (m) => {
  if (m.type() === "error") console.log("[console.error]", m.text());
});
await page.goto(url, { waitUntil: "networkidle", timeout: 90000 });
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await page.waitForTimeout(800);

await page.locator('input[type="password"]').first().fill(pw);
await page.waitForTimeout(400);

const before = await page.locator('img[alt^="相关图片"]').count();
const input = page.locator('input[type="file"][multiple]').first();
await input.setInputFiles(files);

// 等上传完成（最多 40 秒），失败也要留下证据
let ok = true;
try {
  await page.waitForFunction(
    (n) => document.querySelectorAll('img[alt^="相关图片"]').length > n,
    before,
    { timeout: 40000 }
  );
} catch {
  ok = false;
}
await page.waitForTimeout(1200);

const after = await page.locator('img[alt^="相关图片"]').count();
const srcs = await page.locator('img[alt^="相关图片"]').evaluateAll((els) =>
  els.map((e) => (e.getAttribute("src") || "").slice(0, 60))
);
console.log(`缩略图: ${before} → ${after} (${ok ? "成功" : "未增加"})`);
srcs.forEach((s, i) => console.log(`  ${i + 1}. ${s}`));

// 把区块里的报错文字也读出来
const sectionText = await page
  .locator("text=相关图片")
  .first()
  .evaluate((el) => {
    let node = el;
    for (let i = 0; i < 5 && node; i++) node = node.parentElement;
    return node?.innerText?.replace(/\n+/g, " | ").slice(0, 400) ?? "";
  });
console.log("区块文字:", sectionText);

await page.locator("text=相关图片").first().scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await page.screenshot({ path: out });
console.log("saved:", out);
await browser.close();
