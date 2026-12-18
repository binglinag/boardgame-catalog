import { rulebookLinks } from "@/lib/rulebook";
import type { BoardGame } from "@/types/game";

export default function RulebookLinks({ game }: { game: BoardGame }) {
  const { source } = rulebookLinks(game);
  const original = game.rulebook.original;
  const edition = original?.language || game.rulebook.edition;
  return (
    <section aria-label="桌游规则书" className="mb-4">
      <a
        href={`/${game.slug}/rules`}
        className="r-btn r-btn-primary inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md
          bg-accent-600 hover:bg-accent-700 text-white text-[13px] transition-colors"
      >
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1ZM12 6v14" />
        </svg>
        查看规则书
        {(original || source) && edition && <span className="border-l border-current pl-2">{edition}</span>}
      </a>
    </section>
  );
}
