import type { BoardGame } from "@/types/game";

export function rulebookLinks(game: Pick<BoardGame, "id" | "title" | "nameEn" | "rulebook">) {
  const { url, hasAttachment } = game.rulebook;
  let source: string | null = null;
  if (url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "https:" && !parsed.username && !parsed.password) {
        source = parsed.href;
      }
    } catch {
      // 链接录入有误时仍提供附件或搜索入口。
    }
  }

  const query = [game.title, game.nameEn, "桌游 简体中文 规则书"].filter(Boolean).join(" ");
  return {
    source,
    archive: hasAttachment ? `https://app.notion.com/p/${game.id.replace(/-/g, "")}` : null,
    search: `https://www.bing.com/search?q=${encodeURIComponent(query)}`,
  };
}
