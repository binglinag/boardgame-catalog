import { rulebookLinks } from "@/lib/rulebook";
import type { BoardGame } from "@/types/game";

export default function RulebookLinks({ game }: { game: BoardGame }) {
  const { source, search } = rulebookLinks(game);
  const original = game.rulebook.original;
  const edition = original?.language || game.rulebook.edition;
  const href = original?.readable ? `/${game.slug}/rules` : original?.source ?? source ?? search;
  const origin = original?.source || source;
  return (
    <section aria-label="桌游规则书" className="mb-4">
      <a
        href={href}
        target={original?.readable ? undefined : "_blank"}
        rel="noopener noreferrer"
        className="r-btn r-btn-primary inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md
          bg-accent-600 hover:bg-accent-700 text-white text-[13px] transition-colors"
      >
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1ZM12 6v14" />
        </svg>
        {original?.readable ? "阅读原版规则书" : original ? "查看原版来源 ↗" : source ? "桌游规则书" : "搜索中文规则书"}
        {origin && edition && <span className="border-l border-current pl-2">{edition}</span>}
      </a>
      {original && !original.readable && source && source !== original.source && (
        <a href={source} target="_blank" rel="noopener noreferrer"
          className="inline-block ml-3 py-2 text-[13px] underline underline-offset-4">文字版</a>
      )}
      <p className="r-on-felt-sub mt-2 text-[12px] text-ink-3 dark:text-gray-400">
        {origin
          ? `来源 · ${new URL(origin).hostname === "cunlema.cn" ? "村了吗（第三方整理）" : new URL(origin).hostname}`
          : "暂未收录，点击按游戏名搜索"}
      </p>
    </section>
  );
}
