"use client";

import { useState, useMemo, useCallback } from "react";
import GameGrid from "@/components/game-grid";
import FilterBar from "@/components/filter-bar";
import SearchBar from "@/components/search-bar";
import StatsPanel from "@/components/stats-panel";
import RandomPicker from "@/components/random-picker";
import type { BoardGame, GameStatus, SortOption, SortDirection, WeightFilter } from "@/types/game";
import { SORT_DEFAULT_DIRECTION } from "@/types/game";
import { matchesPlayerCount, matchesBestPlayerCount } from "@/lib/player-count";
import { matchesWeight } from "@/lib/weight-filter";

/**
 * 数值排序：空值永远垫底，不随正逆序翻到最前面
 * s = 1 升序（低→高），s = -1 降序（高→低）
 */
function compareNum(a: number | null, b: number | null, s: 1 | -1): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return (a - b) * s;
}

interface Props {
  initialGames: BoardGame[];
  initialTags: string[];
  /** 服务端算好的拼音索引，按 game.id 取 */
  searchKeyById: Record<string, string>;
  sessionCountByGame: Record<string, number>;
  totalSessions: number;
}

export default function ClientHome({
  initialGames,
  initialTags,
  searchKeyById,
  sessionCountByGame,
  totalSessions,
}: Props) {
  const [games] = useState<BoardGame[]>(initialGames);
  const [tags] = useState<string[]>(initialTags);
  const [status, setStatus] = useState<GameStatus | "全部">("全部");
  const [tag, setTag] = useState<string | null>(null);
  const [playerCount, setPlayerCount] = useState<number | "全部">("全部");
  const [bestPlayerCount, setBestPlayerCount] = useState<number | "全部">("全部");
  const [weightFilter, setWeightFilter] = useState<WeightFilter>("全部");
  // 默认按「我的评分」排：这是自己的图鉴，自己的判断优先。
  // 还没评分的会排在后面，此时回退按 BGG 评分排（见下方 sort）
  const [sortBy, setSortBy] = useState<SortOption>("myRating");
  // 正逆序：默认沿用每个依据的自然方向（评分/重度/年份高的在前，名称 A→Z）
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [searchQuery, setSearchQuery] = useState("");
  const [showStats, setShowStats] = useState(false);

  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
  }, []);

  // 换排序依据时把方向重置成该依据的自然方向，避免「按名称排」一上来是 Z→A
  const handleSortChange = useCallback((next: SortOption) => {
    setSortBy(next);
    setSortDir(SORT_DEFAULT_DIRECTION[next] ?? "desc");
  }, []);

  const handleSortDirToggle = useCallback(() => {
    setSortDir((d) => (d === "asc" ? "desc" : "asc"));
  }, []);

  const filteredGames = useMemo(() => {
    let result = [...games];

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      // 索引在服务端算好了（标题 / 英文名 / 全拼 / 首字母），这里只剩一次子串匹配
      result = result.filter((g) => (searchKeyById[g.id] ?? "").includes(q));
    }

    if (status !== "全部") result = result.filter((g) => g.status.includes(status));
    if (tag) result = result.filter((g) => g.tags.includes(tag));
    if (playerCount !== "全部") {
      result = result.filter((g) => matchesPlayerCount(g, playerCount));
    }
    if (bestPlayerCount !== "全部") {
      result = result.filter((g) => matchesBestPlayerCount(g, bestPlayerCount));
    }
    if (weightFilter !== "全部") {
      result = result.filter((g) => matchesWeight(g, weightFilter));
    }
    result.sort((a, b) => {
      // s = 1 升序，-1 降序
      const s: 1 | -1 = sortDir === "asc" ? 1 : -1;
      switch (sortBy) {
        case "rating": return compareNum(a.rating, b.rating, s);
        // 未评分的排在最后，而不是当成 0 分垫底之外再混在已评分里
        case "myRating": {
          const byMine = compareNum(a.myRating, b.myRating, s);
          // 两边都没评分（或者同分）时回退按 BGG 评分排
          return byMine !== 0 ? byMine : compareNum(a.rating, b.rating, s);
        }
        case "weight": return compareNum(a.weight, b.weight, s);
        case "year": return compareNum(a.year, b.year, s);
        case "title": return a.title.localeCompare(b.title, "zh") * s;
        case "playCount": {
          const aCount = sessionCountByGame[a.title] ?? 0;
          const bCount = sessionCountByGame[b.title] ?? 0;
          return (aCount - bCount) * s;
        }
        default: return 0;
      }
    });
    return result;
  }, [games, status, tag, playerCount, bestPlayerCount, weightFilter, sortBy, sortDir, searchQuery, searchKeyById, sessionCountByGame]);

  const isSearching = searchQuery.trim().length > 0;

  return (
    <>
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
        {/* 标题区 + 搜索框 + 统计开关 */}
        <div className="mb-5 animate-fade-in">
          <div className="flex items-end justify-between flex-wrap gap-3">
            <div className="flex items-baseline gap-2 min-w-0">
              {/* 复古皮肤下这块背景是深绿毡布，墨色数字只剩 1.57:1，必须反白 */}
              <span className="r-on-felt tnum text-2xl font-medium text-ink dark:text-gray-100 leading-none">
                {filteredGames.length}
              </span>
              <span className="r-on-felt-sub text-[12.5px] text-ink-3 dark:text-gray-500">
                {isSearching ? `个结果 · 搜索「${searchQuery}」` : "款桌游"}
                {!isSearching && status !== "全部" && ` · ${status}`}
                {!isSearching && tag && ` · #${tag}`}
                {!isSearching && playerCount !== "全部" && ` · ${playerCount}人`}
                {!isSearching && bestPlayerCount !== "全部" && ` · 最佳${bestPlayerCount}人`}
                {!isSearching && weightFilter !== "全部" && ` · ${weightFilter}度策略`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowStats(!showStats)}
                className={`r-btn px-3.5 py-1.5 rounded-md text-[12.5px] whitespace-nowrap min-w-[84px] transition-colors ${
                  showStats
                    ? "bg-accent-600 text-white border-accent-600"
                    : "bg-white dark:bg-gray-800 text-ink-2 dark:text-gray-400 border-line-strong dark:border-gray-600 hover:border-accent-500 hover:text-accent-700 dark:hover:text-accent-300"
                }`}
              >
                {showStats ? "收起统计" : "查看统计"}
              </button>
              <SearchBar onSearch={handleSearch} />
            </div>
          </div>
        </div>

        {/* 统计面板 */}
        {showStats && (
          <StatsPanel
            games={games}
            totalSessions={totalSessions}
            sessionCountByGame={sessionCountByGame}
          />
        )}

        {/* 随机选一款 */}
        <div className="mb-5">
          <RandomPicker games={filteredGames} />
        </div>

        {/* 筛选栏 */}
        <div className="mb-8">
          <FilterBar
            status={status}
            tag={tag}
            playerCount={playerCount}
            bestPlayerCount={bestPlayerCount}
            weightFilter={weightFilter}
            sortBy={sortBy}
            sortDir={sortDir}
            allTags={tags}
            onStatusChange={setStatus}
            onTagChange={setTag}
            onPlayerCountChange={setPlayerCount}
            onBestPlayerCountChange={setBestPlayerCount}
            onWeightChange={setWeightFilter}
            onSortChange={handleSortChange}
            onSortDirToggle={handleSortDirToggle}
          />
        </div>

        {/* 桌游列表
            以前这里用 mounted 把首屏渲染成未筛选的全量列表，挂载后再换成
            filteredGames —— 等于 93 张卡片白渲染两遍，而且首屏顺序和最终顺序
            不一致会跳一下。筛选和排序都只依赖 props/state，结果是确定的，
            直接渲染不会hydration 不匹配。 */}
        <GameGrid games={filteredGames} sessionCountByGame={sessionCountByGame} />

        {filteredGames.length === 0 && games.length > 0 && (
          <div className="text-center py-20">
            <p className="r-empty text-ink-3 dark:text-gray-500 text-[13px]">
              {isSearching
                ? `没有找到包含「${searchQuery}」的桌游`
                : "没有匹配的桌游，试试换一个筛选条件"}
            </p>
          </div>
        )}
      </div>
    </>
  );
}
