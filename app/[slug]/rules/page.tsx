import { notFound } from "next/navigation";
import { getGameBySlug } from "@/lib/notion";
import { rulebookLinks } from "@/lib/rulebook";
import Reader from "./reader";

export const dynamic = "force-dynamic";
export const metadata = { title: "原版规则书", robots: { index: false } };

export default async function Rules({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(slug)) notFound();
  const game = await getGameBySlug(slug);
  if (!game?.rulebook.original?.readable) notFound();
  return <Reader key={slug} id={slug} title={game.title} {...game.rulebook.original}
    backup={rulebookLinks(game).source} />;
}
