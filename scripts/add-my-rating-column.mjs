// 一次性：给桌游库加「我的评分」列（number）
import { readFileSync } from "node:fs";
import { Client } from "@notionhq/client";

const env = {};
for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
}

const notion = new Client({ auth: env.NOTION_API_KEY });
const dbId = env.NOTION_DATABASE_ID;
const PROP = "我的评分";

const db = await notion.databases.retrieve({ database_id: dbId });
if (!("properties" in db)) throw new Error("读不到表结构");

if (PROP in db.properties) {
  console.log(`「${PROP}」已存在：`, db.properties[PROP].type);
} else {
  await notion.databases.update({
    database_id: dbId,
    properties: { [PROP]: { number: { format: "number" } } },
  });
  console.log(`已创建「${PROP}」列（number）`);
}

// 顺带确认「评分」列（BGG）的类型，避免两个评分混淆
const bgg = db.properties["评分"];
console.log("「评分」列类型:", bgg?.type ?? "不存在");
