"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import PlayerFilter from "./player-filter";
import { hasPlayers } from "@/lib/leaderboard-stats";
import { formatDay } from "@/lib/catalog-format";
import type { BoardGame } from "@/types/game";
import type { PlaySession } from "@/types/session";
import type { Player } from "@/types/player";

/**
 * 按玩家看「玩过哪些桌游」
 *
 * 数据全部来自对局记录，不是图鉴的状态列 —— 只有真开过局才算玩过。
 * 勾选多人时沿用对局记录页的规则：只看他们同时在场的局，
 * 所以「A + B 玩过的桌游」= 两人一起玩过的，而不是各自玩过的并集。
 */
export default function PlayedGames({
  players,
  games,
  sessions,
  initialSelected,
}: {
  players: Player[];
  games: BoardGame[];
  sessions: PlaySession[];
  initialSelected: string[];
}) {
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(initialSelected)
  );

  const selectedPlayers = useMemo(
    () => players.filter((p) => selected.has(p.id)),
    [players, selected]
  );

  const scopedSessions = useMemo(
    () =>
      selectedPlayers.length === 0
        ? sessions
        : sessions.filter((s) => hasPlayers(s, selectedPlayers)),
    [sessions, selectedPlayers]
  );

  // 图鉴索引：按 ID 和名称各建一份，改名或老数据缺 ID 时也能对上封面
  const gameById = useMemo(() => {
    const m = new Map<string, BoardGame>();
    for (const g of games) m.set(g.id, g);
    return m;
  }, [games]);
  const gameByTitle = useMemo(() => {
    const m = new Map<string, BoardGame>();
    for (const g of games) m.set(g.title, g);
    return m;
  }, [games]);

  const played = useMemo(() => {
    interface Row {
      key: string;
      gameId?: string;
      title: string;
      count: number;
      lastDate: string;
    }
    const map = new Map<string, Row>();

    for (const s of scopedSessions) {
      const key = s.gameId ?? s.gameTitle;
      let row = map.get(key);
      if (!row) {
        row = { key, gameId: s.gameId, title: s.gameTitle, count: 0, lastDate: "" };
        map.set(key, row);
      }
      row.count += 1;
      if (s.date > row.lastDate) row.lastDate = s.date;
    }

    return [...map.values()]
      .map((row) => ({
        ...row,
        game: (row.gameId ? gameById.get(row.gameId) : undefined) ?? gameByTitle.get(row.title),
      }))
      .sort((a, b) => b.count - a.count || b.lastDate.localeCompare(a.lastDate));
  }, [scopedSessions, gameById, gameByTitle]);

  const totalPlays = scopedSessions.length;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const scopeLabel =
    selectedPlayers.length === 0
      ? "全部玩家"
      : selectedPlayers.map((p) => p.name).join(" + ");

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <Link
        href="/leaderboard"
        className="r-on-felt inline-flex items-center gap-1.5 text-[12.5px] text-ink-3 dark:text-gray-500 hover:text-accent-700 dark:hover:text-accent-300 transition-colors mb-6 group"
      >
        <svg className="w-4 h-4 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        玩家排行榜
      </Link>

      <div className="mb-8">
        <h1 className="r-on-felt font-serif text-[24px] font-semibold text-ink dark:text-gray-100 mb-1">
          玩过的桌游
        </h1>
        <p className="r-on-felt-sub text-sm text-gray-500 dark:text-gray-400">
          {scopeLabel} · {played.length} 款 · {totalPlays} 场对局
        </p>
      </div>

      <div className="mb-7">
        <div className="flex flex-wrap items-center gap-2">
          <PlayerFilter
            players={players}
            selected={selected}
            onToggle={toggle}
            onClear={() => setSelected(new Set())}
          />
        </div>
      </div>

      {played.length === 0 ? (
        <div className="r-panel rounded-lg border border-line dark:border-gray-700 bg-white dark:bg-gray-800 px-6 py-14 text-center">
          <p className="text-[13px] text-ink-2 dark:text-gray-300 mb-1.5">
            {selected.size === 0
              ? "还没有对局记录"
              : `这 ${selected.size} 位玩家没有一起玩过的桌游`}
          </p>
          <p className="text-[11.5px] text-ink-3 dark:text-gray-500">
            {selected.size === 0
              ? "在任意桌游详情页点「记录对局」就能开始"
              : "只有其中一位在场的对局不计入，换一组玩家或点「全部」"}
          </p>
        </div>
      ) : (
        <div className="r-table rounded-lg border border-line dark:border-gray-700 overflow-hidden">
          {played.map((row, i) => {
            const cover = row.game?.coverUrl ?? null;
            const weight = row.game?.weight;
            const meta = [
              weight != null ? `重度 ${weight}` : null,
              row.game?.players ? `${row.game.players} 人` : null,
            ].filter(Boolean);

            const inner = (
              <>
                <span className="w-6 shrink-0 tnum text-[11px] text-ink-3 dark:text-gray-500">
                  {i + 1}
                </span>

                <span className="relative w-9 h-11 shrink-0 rounded overflow-hidden bg-paper-deep dark:bg-gray-700 border border-line dark:border-gray-600">
                  {cover ? (
                    <Image
                      src={cover}
                      alt={row.title}
                      fill
                      sizes="36px"
                      className="object-cover"
                    />
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center text-[13px] text-ink-3 dark:text-gray-500">
                      {row.title.charAt(0)}
                    </span>
                  )}
                </span>

                <span className="flex-1 min-w-0">
                  <span className="block text-[13px] font-medium text-ink dark:text-gray-100 truncate">
                    {row.title}
                  </span>
                  {meta.length > 0 && (
                    <span className="block text-[11px] text-ink-3 dark:text-gray-500 truncate">
                      {meta.join(" · ")}
                    </span>
                  )}
                </span>

                <span className="shrink-0 text-right">
                  <span className="block tnum text-[13px] text-ink dark:text-gray-100">
                    {row.count} 次
                  </span>
                  <span className="block tnum text-[10.5px] text-ink-3 dark:text-gray-500">
                    {formatDay(row.lastDate) || "—"}
                  </span>
                </span>
              </>
            );

            const cls =
              "flex items-center gap-3 px-3 py-2.5 transition-colors " +
              (i > 0 ? "border-t border-line dark:border-gray-700/60 " : "");

            return row.gameId ? (
              <Link
                key={row.key}
                href={`/${row.gameId}`}
                className={`${cls} hover:bg-paper-deep/60 dark:hover:bg-gray-800/60`}
              >
                {inner}
              </Link>
            ) : (
              <div key={row.key} className={cls}>
                {inner}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-5 flex items-center justify-between gap-3 flex-wrap">
        <p className="text-[11.5px] text-ink-3 dark:text-gray-500">
          次数来自对局记录，没开过局的桌游不会出现在这里
        </p>
        <Link
          href={
            selected.size > 0
              ? `/sessions?players=${[...selected].join(",")}`
              : "/sessions"
          }
          className="r-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-line-strong dark:border-gray-600
            text-[12.5px] text-ink-2 dark:text-gray-400
            hover:border-accent-500 hover:text-accent-700
            dark:hover:border-accent-600 dark:hover:text-accent-300
            transition-colors"
        >
          看这批对局记录
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <path d="M5 12h14" />
            <path d="M13 6l6 6-6 6" />
          </svg>
        </Link>
      </div>
    </div>
  );
}
