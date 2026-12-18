// 桌游数据类型定义
export interface BoardGame {
  id: string;
  slug: string;
  /** 图鉴编号（Notion「编号」列），一旦分配不再变动 */
  number: number | null;
  /** Notion 页面的创建时间，详情页页脚用 */
  createdTime: string;
  title: string;
  nameEn: string;
  players: string;               // 支持人数
  bestPlayers: string;            // 最佳人数
  playTime: string;
  year: number | null;
  designer: string;
  /** BGG 社区评分（0-10），外部参考 */
  rating: number | null;
  /** 我的评分（0-10），自己的判断 */
  myRating: number | null;
  weight: number | null;        // 重度 1-5
  status: GameStatus[];         // 状态（多选）
  playCount: number | null;
  tags: string[];
  coverUrl: string | null;
  extraImages: string[];        // 相关图片
  bggUrl: string | null;
  rulebook: {
    original?: { language: string; source: string; readable: boolean } | null;
    url: string | null;
    edition: string;
    hasAttachment: boolean;
  };
  price: number | null;         // 购买价格
  priceNotes: string;           // 价格备注
  review: string;
}

export type GameStatus = "已收藏" | "想玩" | "已玩过" | "不好玩";

/** 重度筛选档位（按 BGG weight 划分） */
export type WeightFilter = "全部" | "轻" | "中" | "重";

/** 可选的状态标签全集（编辑器里的多选按钮） */
export const GAME_STATUS_OPTIONS: GameStatus[] = ["已收藏", "想玩", "已玩过", "不好玩"];

/**
 * 网页编辑器的表单数据
 * 所有字段统一用 string，交给 Server Action 转成 Notion 需要的类型
 */
export interface GameEditForm {
  title: string;
  nameEn: string;
  players: string;
  bestPlayers: string;
  playTime: string;
  year: string;
  designer: string;
  rating: string;
  /** 我的评分（0-10），自己的判断 */
  myRating: string;
  weight: string;
  status: string[];
  tags: string;
  coverUrl: string;
  extraImages: string;   // 每行一个 URL
  bggUrl: string;
  price: string;
  priceNotes: string;
  review: string;
}

// 筛选条件
export interface GameFilters {
  status: GameStatus | "全部";
  tag: string | null;
  playerCount: number | "全部";   // 玩家人数筛选
  sortBy: SortOption;
}

export type SortOption = "rating" | "myRating" | "year" | "title" | "playCount" | "playTime" | "weight";

/** 排序方向：asc 升序（低→高 / A→Z），desc 降序（高→低 / Z→A） */
export type SortDirection = "asc" | "desc";

/**
 * 换排序依据时回到该依据的「自然方向」
 * 数值类默认高的在前，名称默认 A→Z；用户点方向按钮可以随时反转
 */
export const SORT_DEFAULT_DIRECTION: Record<SortOption, SortDirection> = {
  myRating: "desc",
  rating: "desc",
  weight: "desc",
  year: "desc",
  playCount: "desc",
  playTime: "desc",
  title: "asc",
};
