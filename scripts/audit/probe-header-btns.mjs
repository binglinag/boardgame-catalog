// 量顶栏右侧图标的实际颜色（复古皮肤下）
import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "zh-CN" });
await ctx.addInitScript(() => {
  localStorage.setItem("skin", "retro");
  document.documentElement.dataset.skin = "retro";
});
const page = await ctx.newPage();
await page.goto("http://localhost:3000", { waitUntil: "networkidle", timeout: 90000 });
await page.waitForTimeout(800);

const info = await page.evaluate(() => {
  const header = document.querySelector("header");
  const nodes = [...header.querySelectorAll("a,button")].filter((el) => el.offsetWidth > 0);
  const last = nodes.slice(-4);
  return last.map((el) => {
    const cs = getComputedStyle(el);
    const svg = el.querySelector("svg");
    const scs = svg ? getComputedStyle(svg) : null;
    return {
      tag: el.tagName,
      href: el.getAttribute("href") || null,
      label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 12),
      cls: (el.className || "").toString().slice(0, 60),
      color: cs.color,
      borderColor: cs.borderTopColor,
      bg: cs.backgroundColor,
      svgColor: scs ? scs.color : null,
    };
  });
});
console.log(JSON.stringify(info, null, 2));
await browser.close();
