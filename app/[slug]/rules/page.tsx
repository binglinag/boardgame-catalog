import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { getGameBySlug } from "@/lib/notion";
import { rulebookLinks } from "@/lib/rulebook";
import { validReader, readerCookie } from "@/lib/reader-session";
import Reader from "./reader";
import Login from "./login";
import { logout } from "./session";

export const dynamic = "force-dynamic";
export const metadata = { title: "桌游规则书", robots: { index: false } };

export default async function Rules({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ version?: string }>;
}) {
  const { slug } = await params;
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(slug)) notFound();
  const game = await getGameBySlug(slug);
  if (!game) notFound();
  const { original, hasAttachment, edition } = game.rulebook;
  const { source } = rulebookLinks(game);
  const signedIn = validReader((await cookies()).get(readerCookie)?.value);
  const base = "/" + slug + "/rules";
  const text = !!(signedIn && hasAttachment && source && (!original || (await searchParams).version === "text"));
  const book = text ? { language: edition || "文字版", source: source! } : original;
  if (book && (signedIn || original?.readable)) {
    const backup = text ? (original ? base : null) : signedIn && hasAttachment && source ? base + "?version=text" : source;
    return <Reader key={base + text} id={slug} title={game.title} language={book.language}
      source={book.source} backup={backup} text={text} signedIn={signedIn} />;
  }

  const available = original || (source && hasAttachment);
  return <main className="max-w-lg mx-auto px-5 py-10">
    <a href={"/" + slug} className="text-sm">‹ 返回详情</a>
    <section className="mt-6 p-6 rounded-xl bg-[#fcfaf5] text-[#35291f] border border-[#ded5c7]">
      <p className="text-xs text-[#963510] mb-2">桌游规则书</p>
      <h1 className="text-2xl font-serif font-bold">{game.title}</h1>
      <p className="mt-3 text-sm text-[#766957]">{original ? "原版 · " + original.language : source ? "文字版 · " + edition : "暂未收录规则书"}</p>
      {available && !signedIn && <>
        <p className="mt-5 text-sm">馆藏文件仅限管理员私人阅读，登录后可连续阅读 8 小时。</p>
        <Login />
      </>}
      {signedIn && <form action={logout}><button className="mt-4 text-sm">退出私人阅读</button></form>}
      {(original || source) && <footer className="flex flex-wrap gap-5 border-t mt-6 pt-4 text-sm underline underline-offset-4">
        {original && <a href={original.source} target="_blank" rel="noreferrer">原版来源 ↗</a>}
        {source && <a href={source} target="_blank" rel="noreferrer">文字版来源 ↗</a>}
      </footer>}
    </section>
  </main>;
}
