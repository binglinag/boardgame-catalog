"use client";

import { useState } from "react";
import CustomSelect from "./custom-select";
import { WEIGHT_TIERS } from "@/lib/weight-filter";
import type { GameStatus, SortOption, SortDirection, WeightFilter } from "@/types/game";

interface FilterBarProps {
  status: GameStatus | "全部";
  tag: string | null;
  playerCount: number | "全部";
  bestPlayerCount: number | "全部";
  weightFilter: WeightFilter;
  sortBy: SortOption;
  sortDir: SortDirection;
  allTags: string[];
  onStatusChange: (status: GameStatus | "全部") => void;
  onTagChange: (tag: string | null) => void;
  onPlayerCountChange: (count: number | "全部") => void;
  onBestPlayerCountChange: (count: number | "全部") => void;
  onWeightChange: (weight: WeightFilter) => void;
  onSortChange: (sort: SortOption) => void;
  onSortDirToggle: () => void;
}

const STATUS_OPTIONS: Array<GameStatus | "全部"> = ["全部", "已收藏", "想玩", "已玩过", "不好玩"];

const PLAYER_COUNT_OPTIONS: Array<{ value: number | "全部"; label: string }> = [
  { value: "全部", label: "全部" },
  { value: 1, label: "1人" },
  { value: 2, label: "2人" },
  { value: 3, label: "3人" },
  { value: 4, label: "4人" },
  { value: 5, label: "5人" },
  { value: 6, label: "6人" },
  { value: 7, label: "7人+" },
];

// 最佳人数沿用同一批人数档位
const BEST_COUNT_OPTIONS: Array<{ value: number | "全部"; label: string }> = [
  { value: "全部", label: "全部" },
  ...PLAYER_COUNT_OPTIONS.slice(1),
];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "myRating", label: "我的评分" },
  { value: "rating", label: "BGG 评分" },
  { value: "weight", label: "重度" },
  { value: "year", label: "年份" },
  { value: "title", label: "名称" },
  { value: "playCount", label: "游玩次数" },
];

/**
 * 筛选项
 *
 * 旧实现按组给了五套配色（紫 / 琥珀 / 绿 / 洋红 / 靛蓝），
 * 一行里能出现五种高饱和色块，色板完全失控。
 * 现在只有一种强调色：选中砖红实心，未选中透明描边。
 */
function ChipButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`r-chip-sm px-2.5 py-1 rounded text-[12.5px] whitespace-nowrap border transition-colors ${
        active
          ? "bg-accent-600 text-white border-accent-600"
          : "bg-transparent text-ink-2 dark:text-gray-400 border-line-strong dark:border-gray-600 hover:border-accent-500 hover:text-accent-700 dark:hover:text-accent-300"
      }`}
    >
      {children}
    </button>
  );
}

function FilterRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2.5">
      {/* 复古皮肤下这行字直接压在毡布上，需 r-on-felt-sub 提升对比度 */}
      <span className="r-on-felt-sub w-9 shrink-0 pt-1 text-[11px] tracking-wide text-ink-3 dark:text-gray-500">
        {label}
      </span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

export default function FilterBar({
  status, tag, playerCount, bestPlayerCount, weightFilter, sortBy, sortDir, allTags,
  onStatusChange, onTagChange, onPlayerCountChange, onBestPlayerCountChange,
  onWeightChange, onSortChange, onSortDirToggle,
}: FilterBarProps) {
  // 默认收起：五行筛选常年展开会吃掉半屏，而大部分人多数时候只是浏览
  const [expanded, setExpanded] = useState(false);

  const sortLabel = SORT_OPTIONS.find((o) => o.value === sortBy)?.label ?? "评分";

  // 生效中的条件，收起来时用 chips 回显，免得列表被过滤了却看不出原因
  const activeFilters: Array<{ key: string; label: string; clear: () => void }> = [];
  if (status !== "全部") {
    activeFilters.push({ key: "status", label: `状态：${status}`, clear: () => onStatusChange("全部") });
  }
  if (playerCount !== "全部") {
    activeFilters.push({ key: "players", label: `人数：${playerCount}人`, clear: () => onPlayerCountChange("全部") });
  }
  if (bestPlayerCount !== "全部") {
    activeFilters.push({ key: "best", label: `最佳：${bestPlayerCount}人`, clear: () => onBestPlayerCountChange("全部") });
  }
  if (weightFilter !== "全部") {
    const tier = WEIGHT_TIERS.find((t) => t.value === weightFilter);
    activeFilters.push({
      key: "weight",
      label: `重度：${tier?.label ?? weightFilter}`,
      clear: () => onWeightChange("全部"),
    });
  }
  if (tag !== null) {
    activeFilters.push({ key: "tag", label: `标签：${tag}`, clear: () => onTagChange(null) });
  }

  const activeCount = activeFilters.length;

  function clearAll() {
    onStatusChange("全部");
    onPlayerCountChange("全部");
    onBestPlayerCountChange("全部");
    onWeightChange("全部");
    onTagChange(null);
  }

  return (
    <div className="flex flex-col gap-2.5">
      {/* 顶栏：筛选开关 + 生效条件 + 排序，收起时只留这一行 */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="r-chip-sm inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded
            text-[12.5px] border border-line-strong dark:border-gray-600
            text-ink-2 dark:text-gray-300
            hover:border-accent-500 hover:text-accent-700 dark:hover:text-accent-300
            transition-colors"
        >
          <svg className="w-3.5 h-3.5 text-ink-3 dark:text-gray-500" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" viewBox="0 0 24 24">
            <path d="M3 6h18M7 12h10M10 18h4" />
          </svg>
          筛选
          {activeCount > 0 && (
            <span className="min-w-[16px] h-4 px-1 inline-flex items-center justify-center
              rounded bg-accent-600 text-white text-[10px] leading-none tnum">
              {activeCount}
            </span>
          )}
          <svg
            className={`w-3.5 h-3.5 transition-transform duration-150 ${expanded ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            viewBox="0 0 24 24"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>

        {/* 收起时把生效条件摊开，点 × 直接去掉 */}
        {!expanded &&
          activeFilters.map((f) => (
            <span
              key={f.key}
              className="r-chip-sm inline-flex items-center gap-1 pl-2 pr-1 py-1 rounded
                text-[11.5px] border border-line dark:border-gray-700
                bg-accent-50 dark:bg-accent-900/25 text-accent-700 dark:text-accent-300"
            >
              {f.label}
              <button
                type="button"
                onClick={f.clear}
                aria-label={`清除${f.label}`}
                className="w-4 h-4 flex items-center justify-center rounded-sm
                  hover:bg-accent-600 hover:text-white transition-colors"
              >
                <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" viewBox="0 0 24 24">
                  <path d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          ))}

        {!expanded && activeCount > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="r-on-felt-sub text-[11.5px] text-ink-3 dark:text-gray-500 hover:text-accent-700 dark:hover:text-accent-300 transition-colors"
          >
            清除全部
          </button>
        )}

        <div className="ml-auto shrink-0 flex items-center gap-1.5">
          <CustomSelect
            value={sortBy}
            options={SORT_OPTIONS.map((opt) => ({
              value: opt.value,
              label: `按${opt.label}排序`,
              shortLabel: opt.label,
            }))}
            onChange={(v) => onSortChange(v as SortOption)}
            className="w-36"
          />
          {/* 正逆序开关：箭头朝上=升序，朝下=降序；文案跟着变，不用猜 */}
          <button
            type="button"
            onClick={onSortDirToggle}
            aria-label={sortDir === "asc" ? "当前升序，点击切换为降序" : "当前降序，点击切换为升序"}
            title={sortDir === "asc" ? "升序：低→高 / A→Z" : "降序：高→低 / Z→A"}
            className="r-chip-sm inline-flex items-center gap-1 px-2 py-2 rounded
              text-[12.5px] whitespace-nowrap border border-line dark:border-gray-600
              bg-white dark:bg-gray-800 text-ink-2 dark:text-gray-300
              hover:border-accent-500 hover:text-accent-700 dark:hover:text-accent-300
              transition-colors"
          >
            <svg
              className="w-3.5 h-3.5 text-ink-3 dark:text-gray-500"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              {sortDir === "asc" ? (
                <path d="M12 19V5M5 12l7-7 7 7" />
              ) : (
                <path d="M12 5v14M5 12l7 7 7-7" />
              )}
            </svg>
            {sortDir === "asc" ? "升序" : "降序"}
          </button>
        </div>
      </div>

      {/* 展开后的完整筛选 */}
      {expanded && (
        <div className="flex flex-col gap-2.5 pt-3 border-t border-line dark:border-gray-700 animate-fade-in">
          <FilterRow label="状态">
            {STATUS_OPTIONS.map((s) => (
              <ChipButton key={s} active={status === s} onClick={() => onStatusChange(s)}>
                {s}
              </ChipButton>
            ))}
          </FilterRow>

          <FilterRow label="人数">
            {PLAYER_COUNT_OPTIONS.map((opt) => (
              <ChipButton
                key={opt.label}
                active={playerCount === opt.value}
                onClick={() => onPlayerCountChange(opt.value)}
              >
                {opt.label}
              </ChipButton>
            ))}
          </FilterRow>

          <FilterRow label="最佳">
            {BEST_COUNT_OPTIONS.map((opt) => (
              <ChipButton
                key={`best-${opt.label}`}
                active={bestPlayerCount === opt.value}
                onClick={() => onBestPlayerCountChange(opt.value)}
              >
                {opt.label}
              </ChipButton>
            ))}
          </FilterRow>

          <FilterRow label="重度">
            <ChipButton
              active={weightFilter === "全部"}
              onClick={() => onWeightChange("全部")}
            >
              全部
            </ChipButton>
            {WEIGHT_TIERS.map((tier) => (
              <ChipButton
                key={tier.value}
                active={weightFilter === tier.value}
                onClick={() => onWeightChange(tier.value)}
              >
                {tier.label}
              </ChipButton>
            ))}
          </FilterRow>

          {allTags.length > 0 && (
            <FilterRow label="标签">
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto sm:max-h-none sm:overflow-visible">
                <ChipButton active={tag === null} onClick={() => onTagChange(null)}>
                  全部
                </ChipButton>
                {allTags.map((t) => (
                  <ChipButton
                    key={t}
                    active={tag === t}
                    onClick={() => onTagChange(tag === t ? null : t)}
                  >
                    {t}
                  </ChipButton>
                ))}
              </div>
            </FilterRow>
          )}

          {activeCount > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={clearAll}
                className="text-[11.5px] text-ink-3 dark:text-gray-500 hover:text-accent-700 dark:hover:text-accent-300 transition-colors"
              >
                清除全部筛选
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
