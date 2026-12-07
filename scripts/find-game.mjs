// 按名称查桌游页面 ID（验证用）
import { readFileSync } from "node:fs";
import { Client } from "@notionhq/client";

const env = {};
for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
}

const keyword = process.argv[2] ?? "";
const notion = new Client({ auth: env.NOTION_API_KEY });

let cursor;
const hits = [];
do {
  const res = await notion.databases.query({
    database_id: env.NOTION_DATABASE_ID,
    page_size: 100,
    ...(cursor ? { start_cursor: cursor } : {}),
  });
  for (const p of res.results) {
    if (!("properties" in p)) continue;
    const title = (Object.values(p.properties).find((v) => v.type === "title")?.title ?? [])
      .map((t) => t.plain_text)
      .join("");
    if (title.includes(keyword)) hits.push({ id: p.id, title });
  }
  cursor = res.next_cursor;
} while (cursor);

for (const h of hits) console.log(h.id, h.title);
if (hits.length === 0) console.log("没找到包含「" + keyword + "」的条目");
