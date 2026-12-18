import { mayReadOriginal } from "@/lib/rulebook-access";
import { Client } from "@notionhq/client";
import { cache } from "react";
import type { PageObjectResponse } from "@notionhq/client/build/src/api-endpoints";
import type { BoardGame } from "@/types/game";
import { BGG_URL_ALIASES, GAME_PROPS } from "@/lib/notion-schema";
import { isNotFoundError, withNotionRetry } from "@/lib/notion-retry";

// ============================================================
// Notion 客户端初始化
// ============================================================

const notion = new Client({
  auth: process.env.NOTION_API_KEY,
  fetch,
});

const DATABASE_ID = process.env.NOTION_DATABASE_ID ?? "";

// ============================================================
// 类型守卫 & 辅助类型
// ============================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PropObject = Record<string, any>;

function isFullPage(page: unknown): page is PageObjectResponse {
  return (
    typeof page === "object" &&
    page !== null &&
    "properties" in page &&
    "cover" in page
  );
}

function isPropType(prop: unknown, type: string): prop is PropObject {
  return (
    typeof prop === "object" &&
    prop !== null &&
    "type" in prop &&
    (prop as PropObject).type === type
  );
}

// ============================================================
// 属性提取工具
// ============================================================

function getTitle(prop: unknown): string {
  if (isPropType(prop, "title")) {
    return ((prop.title ?? []) as Array<{ plain_text: string }>)
      .map((t) => t.plain_text)
      .join("");
  }
  return "";
}

function getRichText(prop: unknown): string {
  if (isPropType(prop, "rich_text")) {
    return ((prop.rich_text ?? []) as Array<{ plain_text: string }>)
      .map((t) => t.plain_text)
      .join("");
  }
  return "";
}

function getNumber(prop: unknown): number | null {
  if (isPropType(prop, "number")) {
    return typeof prop.number === "number" ? prop.number : null;
  }
  return null;
}

function getSelect(prop: unknown): string | null {
  if (isPropType(prop, "select")) {
    return prop.select?.name ?? null;
  }
  return null;
}

function getMultiSelect(prop: unknown): string[] {
  if (isPropType(prop, "multi_select")) {
    return ((prop.multi_select ?? []) as Array<{ name: string }>).map(
      (s) => s.name
    );
  }
  return [];
}

function getUrl(prop: unknown): string | null {
  if (isPropType(prop, "url")) {
    const raw = typeof prop.url === "string" ? prop.url : null;
    if (!raw) return null;
    // 自动补全协议，避免用户忘记加 https://
    if (!/^https?:\/\//i.test(raw)) {
      return `https://${raw}`;
    }
    return raw;
  }
  return null;
}

/**
 * 容错读 URL：按候选名依次尝试，找到第一个非空的 url 属性
 * 用于应对 Notion 列名实际是 "BGG 链接"（带空格）/"bgg链接" 等变体
 */
function getUrlByNames(props: Record<string, unknown>, names: string[]): string | null {
  for (const name of names) {
    if (name in props) {
      const v = getUrl(props[name]);
      if (v) return v;
    }
  }
  return null;
}

function getFiles(prop: unknown): string | null {
  if (isPropType(prop, "files")) {
    const files = (prop.files ?? []) as Array<{
      file?: { url: string };
      external?: { url: string };
      name: string;
    }>;
    if (files.length > 0) {
      return files[0].file?.url ?? files[0].external?.url ?? null;
    }
  }
  return null;
}

/** 提取所有文件 URL（用于多图字段） */
function getAllFiles(prop: unknown): string[] {
  if (isPropType(prop, "files")) {
    const files = (prop.files ?? []) as Array<{
      file?: { url: string };
      external?: { url: string };
      name: string;
    }>;
    return files.map((f) => f.file?.url ?? f.external?.url ?? "").filter(Boolean);
  }
  return [];
}

// ============================================================
// Notion Page → BoardGame 映射
// ============================================================

// 仅允许桌游库中明确标注来源、语言的原版 PDF。
function originalMetadata(page: PageObjectResponse) {
  if (page.parent.type !== "database_id" || !DATABASE_ID ||
      page.parent.database_id.replaceAll("-", "") !== DATABASE_ID.replaceAll("-", "")) return null;
  const props = page.properties;
  const language = getRichText(props[GAME_PROPS.originalLanguage]).trim();
  const source = getUrl(props[GAME_PROPS.originalSource]);
  const files = props[GAME_PROPS.originalFiles];
  const file = files?.type === "files" ? files.files[0] : undefined;
  if (!language || !source || !file || file.type !== "file" || !/\.pdf$/i.test(file.name)) return null;
  try {
    const url = new URL(source);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return { language, source: url.href, readable: mayReadOriginal(page.id, url.href, file.file.url) };
  } catch { return null; }
}

export async function getRulebookFile(id: string, signedIn: boolean, text: boolean) {
  const page = await withNotionRetry(() => notion.pages.retrieve({ page_id: id }));
  if (!isFullPage(page) || page.archived || !DATABASE_ID || page.parent.type !== "database_id" ||
    page.parent.database_id.replaceAll("-", "") !== DATABASE_ID.replaceAll("-", "")) return null;
  if (text) {
    const files = page.properties[GAME_PROPS.rulebookFiles];
    const file = files?.type === "files" ? files.files[0] : undefined;
    return signedIn && file?.type === "file" && /\.pdf$/i.test(file.name) ? file.file.url : null;
  }
  const original = originalMetadata(page);
  if (!original || (!signedIn && !original.readable)) return null;
  return getFiles(page.properties[GAME_PROPS.originalFiles]);
}

function mapPageToGame(page: PageObjectResponse): BoardGame {
  const props = page.properties as Record<string, unknown>;

  // 封面图优先级: Files & media 列 > Notion 页面封面
  const coverUrl =
    getFiles(props[GAME_PROPS.cover]) ??
    (page.cover?.type === "external"
      ? page.cover.external.url
      : page.cover?.type === "file"
        ? page.cover.file.url
        : null);

  return {
    id: page.id,
    slug: page.id,
    number: getNumber(props[GAME_PROPS.number]),
    createdTime: page.created_time,
    title: getTitle(props[GAME_PROPS.title]),
    nameEn: getRichText(props[GAME_PROPS.nameEn]),
    players: getRichText(props[GAME_PROPS.players]),
    bestPlayers: getRichText(props[GAME_PROPS.bestPlayers]),
    playTime: getRichText(props[GAME_PROPS.playTime]),
    year: getNumber(props[GAME_PROPS.year]),
    designer: getRichText(props[GAME_PROPS.designer]),
    rating: getNumber(props[GAME_PROPS.rating]),
    myRating: getNumber(props[GAME_PROPS.myRating]),
    weight: getNumber(props[GAME_PROPS.weight]),
    status: getMultiSelect(props[GAME_PROPS.status]) as BoardGame["status"],
    playCount: null, // 不再读取 Notion，改为根据对局记录自动统计
    tags: getMultiSelect(props[GAME_PROPS.tags]),
    coverUrl,
    extraImages: getAllFiles(props[GAME_PROPS.extraImages]),
    bggUrl: getUrlByNames(props, BGG_URL_ALIASES),
    rulebook: {
      original: originalMetadata(page),
      url: getUrl(props[GAME_PROPS.rulebookUrl]),
      edition: getRichText(props[GAME_PROPS.rulebookEdition]).trim(),
      // 仅返回附件状态，临时地址保留在服务端。
      hasAttachment: !!getFiles(props[GAME_PROPS.rulebookFiles]),
    },
    price: getNumber(props[GAME_PROPS.price]),
    priceNotes: getRichText(props[GAME_PROPS.priceNotes]),
    review: getRichText(props[GAME_PROPS.review]),
  };
}

// ============================================================
// 公开 API
// ============================================================

/**
 * 获取所有桌游列表
 *
 * 环境变量缺失时返回空数组（本地没配 Notion 也能跑起来）；
 * 但 API 调用失败（限流 / 5xx / fetch failed）一律重试后抛出，
 * 让错误边界渲染「加载失败」——以前是吞掉错误返回空数组，
 * 于是 93 款桌游会显示成「还没有桌游」。
 *
 * @param opts.strict 保留兼容导出备份的调用方式，行为已与默认一致
 */
export async function getAllGames(opts?: { strict?: boolean }): Promise<BoardGame[]> {
  const strict = opts?.strict ?? false;
  const games: BoardGame[] = [];

  if (!DATABASE_ID || !process.env.NOTION_API_KEY) {
    console.warn("[Notion] missing env vars");
    if (strict) {
      throw new Error("桌游数据库未配置（NOTION_API_KEY / NOTION_DATABASE_ID）");
    }
    return games;
  }

  try {
    let cursor: string | null | undefined = undefined;

    do {
      const response = await withNotionRetry(() =>
        notion.databases.query({
          database_id: DATABASE_ID,
          sorts: [{ property: GAME_PROPS.rating, direction: "descending" }],
          page_size: 100,
          ...(cursor ? { start_cursor: cursor } : {}),
        }),
      );

      for (const page of response.results) {
        if (isFullPage(page)) {
          try {
            games.push(mapPageToGame(page));
          } catch {
            // 跳过解析失败的条目
          }
        }
      }

      cursor = response.next_cursor;
    } while (cursor);
  } catch (err) {
    console.error("[Notion] getAllGames failed:", err);
    throw err;
  }

  return games;
}

/**
 * 根据 slug（page ID）获取单个桌游详情
 *
 * 用 cache() 包一层：generateMetadata 和页面本体都调它，同一次请求内只打一次 Notion。
 * 原来查两遍，白白多占一次限流配额（内部集成平均只有 3 req/s）。
 *
 * 返回 null 只代表「Notion 明确说这个页面不存在」；限流 / 5xx / 网络抖动一律抛出去，
 * 由 error.tsx 渲染「加载失败，刷新重试」。以前这些都被 catch 成 null，
 * 于是偶发的限流被显示成 404。
 */
export const getGameBySlug = cache(async function getGameBySlug(
  slug: string,
): Promise<BoardGame | null> {
  try {
    const page = await withNotionRetry(() =>
      notion.pages.retrieve({ page_id: slug }),
    );
    return isFullPage(page) ? mapPageToGame(page) : null;
  } catch (err) {
    if (isNotFoundError(err)) return null;
    console.error("[Notion] getGameBySlug failed:", err);
    throw err;
  }
});

/**
 * 获取所有标签（用于筛选栏）
 */
export async function getAllTags(): Promise<string[]> {
  const games = await getAllGames();
  const tagSet = new Set<string>();
  for (const game of games) {
    for (const tag of game.tags) {
      tagSet.add(tag);
    }
  }
  return Array.from(tagSet).sort();
}

export const ISR_REVALIDATE = 60;
