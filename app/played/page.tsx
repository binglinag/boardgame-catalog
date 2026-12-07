import { Metadata } from "next";
import { getAllGames } from "@/lib/notion";
import { getAllSessions } from "@/lib/notion-sessions";
import { getAllPlayers } from "@/lib/notion-players";
import PlayedGames from "@/components/played-games";

export const runtime = "edge";
export const revalidate = 60;

export const metadata: Metadata = {
  title: "玩过的桌游",
};

interface Props {
  // ?players=id1,id2 由排行榜 / 对局记录页带进来
  searchParams: Promise<{ players?: string }>;
}

export default async function PlayedPage({ searchParams }: Props) {
  const { players: raw } = await searchParams;
  const [games, allSessions, allPlayers] = await Promise.all([
    getAllGames(),
    getAllSessions(),
    getAllPlayers(),
  ]);

  const known = new Set(allPlayers.map((p) => p.id));
  const initialSelected = (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s && known.has(s));

  return (
    <PlayedGames
      players={allPlayers}
      games={games}
      sessions={allSessions}
      initialSelected={initialSelected}
    />
  );
}
