import { rulebookLinks } from "@/lib/rulebook";
import type { BoardGame } from "@/types/game";

export default function RulebookLinks({ game }: { game: BoardGame }) {
  const { source, archive, search } = rulebookLinks(game);
  const available = source || archive;
  const edition = game.rulebook.edition;
  const showSearch = available && edition !== "中文" && edition !== "简体中文";
  return (
    <section aria-label="桌游规则书" className="mb-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <a
          href={source ?? archive ?? search}
          target="_blank"
          rel="noopener noreferrer"
          className="r-btn r-btn-primary inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md
            bg-accent-600 hover:bg-accent-700 text-white text-[13px] transition-colors"
        >
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1ZM12 6v14" />
          </svg>
          {available ? "桌游规则书" : "搜索中文规则书"}
          {available && edition && <span className="border-l border-current pl-2">{edition}</span>}
        </a>
        {source && archive && (
          <a href={archive} target="_blank" rel="noopener noreferrer"
            className="r-on-felt text-[12px] text-ink-2 dark:text-gray-300 underline underline-offset-4 py-2">
            Notion 附件（需权限）
          </a>
        )}
      </div>
      <p className="r-on-felt-sub mt-2 text-[12px] text-ink-3 dark:text-gray-400">
        {source
          ? `来源 · ${new URL(source).hostname === "cunlema.cn" ? "村了吗（第三方整理）" : new URL(source).hostname}`
          : archive ? "在 Notion 查看附件，需访问权限" : "暂未收录，点击按游戏名搜索"}
        {showSearch && (
          <a href={search} target="_blank" rel="noopener noreferrer"
            className="ml-3 inline-block underline underline-offset-4">
            搜索简中基础规则
          </a>
        )}
      </p>
    </section>
  );
}
