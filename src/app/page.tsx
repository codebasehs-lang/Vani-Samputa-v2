import { connection } from "next/server"
import { prisma } from "@/lib/prisma"
import { selectRecurringQuotes } from "@/lib/dailyQuotes"
import { HeroSection } from "@/components/home/HeroSection"
import { StatsStrip } from "@/components/home/StatsStrip"
import { DailyVerseWidget } from "@/components/home/DailyVerseWidget"
import { ContinueListening } from "@/components/home/ContinueListening"
import { RecentlyPlayed } from "@/components/home/RecentlyPlayed"
import { FeaturedPlaylists } from "@/components/home/FeaturedPlaylists"

async function getHomeData() {
  await connection()
  const today = new Date()

  const featuredInclude = {
    lectures: {
      orderBy: { sortOrder: "asc" as const },
      take: 1,
      select: { thumbnail: true, url: true, mediaType: true },
    },
  }

  const [audioCount, videoCount, playlistCount, quotes, audioPlaylists, videoPlaylists] = await Promise.all([
    prisma.lecture.count({ where: { mediaType: "AUDIO" } }),
    prisma.lecture.count({ where: { mediaType: "VIDEO" } }),
    prisma.playlist.count(),
    prisma.dailyVerse.findMany(),
    // Audio playlists have no YouTube fallback image, so only feature those with a custom cover.
    prisma.playlist.findMany({
      where: { mediaType: "AUDIO", coverUrl: { not: null }, NOT: { coverUrl: "" }, lectures: { some: {} } },
      orderBy: { sortOrder: "asc" },
      take: 12,
      include: featuredInclude,
    }),
    prisma.playlist.findMany({
      where: { mediaType: "VIDEO", lectures: { some: {} } },
      orderBy: { sortOrder: "asc" },
      take: 12,
      include: featuredInclude,
    }),
  ])

  const todayVerse = selectRecurringQuotes(quotes, today.getMonth() + 1, today.getDate())[0] ?? null
  return { audioCount, videoCount, playlistCount, todayVerse, audioPlaylists, videoPlaylists }
}

export default async function HomePage() {
  const { audioCount, videoCount, playlistCount, todayVerse, audioPlaylists, videoPlaylists } =
    await getHomeData()

  return (
    <div className="home-page">
      <HeroSection />
      <StatsStrip audioCount={audioCount} videoCount={videoCount} playlistCount={playlistCount} />
      <DailyVerseWidget verse={todayVerse} />
      <ContinueListening />
      <RecentlyPlayed />
      <FeaturedPlaylists audio={audioPlaylists} video={videoPlaylists} />
    </div>
  )
}
