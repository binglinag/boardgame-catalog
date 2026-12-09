import { getAllGames } from "@/lib/notion";
import { getAllSessions } from "@/lib/notion-sessions";
import { buildSearchKey } from "@/lib/search-key";
import ClientHome from "@/components/client-home";

export const runtime = "edge";
// 60 秒：写操作另有 revalidatePath 主动失效，这里只做兜底
// 原来的 86400 会导致代码更新后首页 HTML 仍长时间不刷新
export const revalidate = 60;

export default async function HomePage() {
  // 图鉴库只查一次。标签和拼音索引都从这批数据里派生——
  // 原来额外调 getAllTags()，它内部会把整个库再拉一遍，纯属重复查询。
  const [games, allSessions] = await Promise.all([
    getAllGames(),
    getAllSessions(),
  ]);

  const tagSet = new Set<string>();
  const searchKeyById: Record<string, string> = {};
  const sessionCountByGame: Record<string, number> = {};

  for (const game of games) {
    for (const tag of game.tags) tagSet.add(tag);
    searchKeyById[game.id] = buildSearchKey(game.title, game.nameEn);
  }

  // 计算每款游戏的 session 次数
  for (const session of allSessions) {
    sessionCountByGame[session.gameTitle] =
      (sessionCountByGame[session.gameTitle] ?? 0) + 1;
  }

  return (
    <ClientHome
      initialGames={games}
      initialTags={Array.from(tagSet).sort()}
      searchKeyById={searchKeyById}
      sessionCountByGame={sessionCountByGame}
      // 只传总数：统计面板用不到对局明细，原来把整份记录序列化进 HTML 是白烧带宽
      totalSessions={allSessions.length}
    />
  );
}
