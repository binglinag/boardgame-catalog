/**
 * 详情页加载骨架。
 *
 * 保留这个边界是有实测依据的：它让响应以流式方式立刻吐出骨架，
 * 首字节约 30ms；去掉后要等 3 次 Notion 往返（0.9–2.2s）才有第一个字节，
 * 那段是纯白屏。代价是 notFound() 的 404 状态码会被流式响应固定成 200，
 * 对爬虫和监控不友好，但真人体验更重要。
 *
 * 配色用暖纸灰阶（paper-deep / line），不用 accent：
 * 骨架是「还没有内容」的占位，不该抢强调色。
 * 原来的 violet-* / emerald-* / amber-* 是 2026-11-24 已下线的梦幻紫残留，
 * 在暖纸底色上会闪一下紫。
 */
export default function Loading() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8 animate-pulse">
      {/* 返回按钮骨架 */}
      <div className="h-5 w-20 rounded bg-line dark:bg-gray-800 mb-8" />

      <div className="flex flex-col md:flex-row gap-8">
        {/* 封面图骨架 */}
        <div className="w-full md:w-72 flex-shrink-0">
          <div className="aspect-[4/5] rounded-2xl bg-paper-deep dark:bg-gray-800 border border-line dark:border-gray-700" />
        </div>

        {/* 信息骨架 */}
        <div className="flex-1 space-y-5">
          {/* 标题 */}
          <div className="space-y-2">
            <div className="h-7 w-3/4 rounded bg-line dark:bg-gray-800" />
            <div className="h-5 w-1/2 rounded bg-paper-deep dark:bg-gray-800/60" />
          </div>

          {/* 元数据 Token 行 */}
          <div className="flex gap-2 flex-wrap">
            <div className="h-7 w-16 rounded-full bg-line dark:bg-gray-800" />
            <div className="h-7 w-20 rounded-full bg-paper-deep dark:bg-gray-800/60" />
            <div className="h-7 w-14 rounded-full bg-line dark:bg-gray-800" />
            <div className="h-7 w-12 rounded-full bg-paper-deep dark:bg-gray-800/60" />
          </div>

          {/* 信息卡片 */}
          <div className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-paper-deep/60 dark:bg-gray-800/40 border border-line dark:border-gray-700"
              >
                <div className="h-3 w-10 rounded bg-line dark:bg-gray-700 mb-1.5" />
                <div className="h-5 w-16 rounded bg-line dark:bg-gray-700" />
              </div>
            ))}
          </div>

          {/* 标签 */}
          <div className="flex gap-1.5 flex-wrap">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-6 w-14 rounded-full bg-paper-deep dark:bg-gray-800/60"
              />
            ))}
          </div>

          {/* 评价文本 */}
          <div className="space-y-2">
            <div className="h-4 w-full rounded bg-paper-deep dark:bg-gray-800/60" />
            <div className="h-4 w-5/6 rounded bg-paper-deep dark:bg-gray-800/60" />
            <div className="h-4 w-2/3 rounded bg-paper-deep dark:bg-gray-800/60" />
          </div>
        </div>
      </div>
    </div>
  );
}
