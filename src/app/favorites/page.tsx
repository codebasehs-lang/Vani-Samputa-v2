import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import Link from "next/link"
import { ChevronRight, Headphones, Heart, ListMusic, Play, Video } from "lucide-react"
import type { Metadata } from "next"
import { PageHeader } from "@/components/PageHeader"
import { LectureThumbnail } from "@/components/LectureThumbnail"
import { youtubeThumbnailUrl } from "@/lib/youtube"

export const metadata: Metadata = { title: "My Favorites" }

type Media = "AUDIO" | "VIDEO"

function mediaPath(mediaType: Media) {
  return mediaType === "AUDIO" ? "audio" : "video"
}

function lectureThumbnail(lecture: { thumbnail: string | null; url: string; mediaType: Media }) {
  return lecture.thumbnail || (lecture.mediaType === "VIDEO" ? youtubeThumbnailUrl(lecture.url) : null)
}

function TypePill({ mediaType }: { mediaType: Media }) {
  const Icon = mediaType === "AUDIO" ? Headphones : Video
  return (
    <span className="recent-type" data-type={mediaType === "AUDIO" ? "audio" : "video"}>
      <Icon size={10} />
      {mediaType === "AUDIO" ? "Audio" : "Video"}
    </span>
  )
}

export default async function FavoritesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const session = await auth()
  if (!session?.user?.email) redirect("/login")

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  if (!user) redirect("/login")

  const { tab } = await searchParams
  const [favorites, playlistFavorites] = await Promise.all([
    prisma.userFavorite.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        lecture: {
          select: {
            id: true, title: true, mediaType: true, language: true, playlistId: true, thumbnail: true, url: true,
            playlist: { select: { title: true } },
          },
        },
      },
    }),
    prisma.userPlaylistFavorite.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        playlist: {
          select: {
            id: true, title: true, language: true, category: true, mediaType: true, coverUrl: true,
            _count: { select: { lectures: true } },
            lectures: { orderBy: { sortOrder: "asc" }, take: 1, select: { thumbnail: true, url: true, mediaType: true } },
          },
        },
      },
    }),
  ])
  const activeTab = tab === "playlists" || (tab !== "lectures" && favorites.length === 0 && playlistFavorites.length > 0)
    ? "playlists"
    : "lectures"
  const total = favorites.length + playlistFavorites.length

  return (
    <div className="favorites-page mx-auto max-w-5xl px-4 py-10">
      <PageHeader
        icon={Heart}
        eyebrow="Your saved collection"
        title="My Favorites"
        description="Lectures and playlists you have treasured — return to them anytime."
        crumbs={[{ label: "Home", href: "/" }, { label: "Profile", href: "/profile" }, { label: "Favorites" }]}
      >
        <nav className="flex flex-wrap gap-2" aria-label="Favorite types">
          <Link
            href="/favorites?tab=lectures"
            data-active={activeTab === "lectures"}
            aria-current={activeTab === "lectures" ? "page" : undefined}
            className="chip inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold"
          >
            <Heart size={14} /> Lectures ({favorites.length})
          </Link>
          <Link
            href="/favorites?tab=playlists"
            data-active={activeTab === "playlists"}
            aria-current={activeTab === "playlists" ? "page" : undefined}
            className="chip inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold"
          >
            <ListMusic size={14} /> Playlists ({playlistFavorites.length})
          </Link>
        </nav>
        <span className="page-hero-chip sm:ml-auto">
          <Heart size={13} /> {total} saved item{total !== 1 ? "s" : ""}
        </span>
      </PageHeader>

      {activeTab === "lectures" ? (
        favorites.length === 0 ? (
          <EmptyFavorites icon={Heart} message="Tap the heart on any lecture to save it here." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {favorites.map(({ lecture }) => {
              const href = lecture.playlistId
                ? `/${mediaPath(lecture.mediaType)}/playlist/${lecture.playlistId}?${lecture.mediaType === "AUDIO" ? "lecture" : "video"}=${encodeURIComponent(lecture.id)}`
                : null
              const content = (
                <>
                  <span className="recent-thumb">
                    <LectureThumbnail
                      src={lectureThumbnail(lecture)}
                      alt=""
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    {href && (
                      <span className="recent-thumb-play" aria-hidden="true">
                        <Play size={13} fill="currentColor" className="ml-0.5" />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--foreground)]">{lecture.title}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--muted)]">
                      <TypePill mediaType={lecture.mediaType} />
                      <span>{lecture.language}</span>
                      {lecture.playlist && <span className="truncate">· {lecture.playlist.title}</span>}
                    </span>
                  </span>
                  <Heart size={16} fill="currentColor" className="favorite-mark shrink-0" aria-hidden="true" />
                </>
              )
              return href ? (
                <Link key={lecture.id} href={href} aria-label={`Play ${lecture.title}`} className="recent-card">
                  {content}
                </Link>
              ) : (
                <div key={lecture.id} className="recent-card">
                  {content}
                </div>
              )
            })}
          </div>
        )
      ) : playlistFavorites.length === 0 ? (
        <EmptyFavorites icon={ListMusic} message="Tap the heart on a playlist to save it here." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {playlistFavorites.map(({ playlist }) => {
            const first = playlist.lectures?.[0]
            const cover = playlist.coverUrl || (first ? lectureThumbnail(first) : null)
            return (
              <Link
                key={playlist.id}
                href={`/${mediaPath(playlist.mediaType)}/playlist/${playlist.id}`}
                className="recent-card"
              >
                <span className="recent-thumb">
                  <LectureThumbnail
                    src={cover}
                    alt=""
                    loading="lazy"
                    className={`absolute inset-0 h-full w-full ${playlist.coverUrl ? "object-contain" : "object-cover"}`}
                  />
                  <span className="recent-thumb-play" aria-hidden="true">
                    <Play size={13} fill="currentColor" className="ml-0.5" />
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--foreground)]">{playlist.title}</span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--muted)]">
                    <TypePill mediaType={playlist.mediaType} />
                    <span>{playlist.language} · {playlist.category}</span>
                    <span>· {playlist._count.lectures} lecture{playlist._count.lectures !== 1 ? "s" : ""}</span>
                  </span>
                </span>
                <ChevronRight size={16} className="favorite-go shrink-0" />
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

function EmptyFavorites({ icon: Icon, message }: { icon: typeof Heart; message: string }) {
  return (
    <div className="empty-state flex flex-col items-center gap-4 px-6 py-16 text-center">
      <span className="lecture-icon h-14 w-14 rounded-2xl"><Icon size={24} /></span>
      <div>
        <p className="font-serif text-lg font-semibold text-[var(--foreground)]">Nothing saved yet</p>
        <p className="mt-1 text-sm">{message}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/audio" className="btn-gold inline-flex items-center gap-2 px-5 py-2 text-sm">
          <Headphones size={15} /> Browse Audio
        </Link>
        <Link href="/video" className="chip inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold">
          <Video size={15} /> Watch Video
        </Link>
      </div>
    </div>
  )
}
