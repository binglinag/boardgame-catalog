"use client";

import { useEffect } from "react";

interface Props {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * 详情页的错误边界。
 *
 * 以前限流 / Notion 5xx / 网络抖动都被 getGameBySlug 吞成 null，
 * 于是这里根本不会被触发——用户看到的是一句谎话：「404 页面不存在」。
 * 现在只有 Notion 明确回 object_not_found 才走 notFound()，
 * 其余瞬时故障落到这里，给一个「刷新重试」。
 */
export default function GameError({ error, reset }: Props) {
  useEffect(() => {
    console.error("[Detail Error Boundary]", error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="text-center max-w-sm">
        <p className="tnum text-[11px] tracking-[0.18em] uppercase text-ink-3 dark:text-gray-500 mb-3">
          暂时无法加载
        </p>
        <h2 className="font-serif text-xl font-semibold text-ink dark:text-gray-100 mb-2">
          这款桌游的数据没取到
        </h2>
        <p className="text-[13px] leading-relaxed text-ink-2 dark:text-gray-400 mb-6">
          多半是 Notion 那边在限流或短暂抽风，不是这款桌游被删了。
          点下面重试通常就好了。
        </p>
        <button
          onClick={reset}
          className="r-btn inline-flex items-center gap-2 px-5 py-2 rounded-md
            bg-accent-600 hover:bg-accent-700 text-white text-[13px] font-medium
            border border-accent-600 transition-colors"
        >
          刷新重试
        </button>
        <p className="mt-5">
          <a
            href="/"
            className="text-[12.5px] text-ink-3 dark:text-gray-500
              hover:text-accent-700 dark:hover:text-accent-300
              border-b border-transparent hover:border-accent-600 transition-colors"
          >
            先回图鉴首页
          </a>
        </p>
      </div>
    </div>
  );
}
