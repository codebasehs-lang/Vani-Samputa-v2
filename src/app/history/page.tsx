import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import Link from "next/link"
import { ArrowUpRight, Headphones, History } from "lucide-react"
import type { Metadata } from "next"
import { PageHeader } from "@/components/PageHeader"
import { LectureThumbnail } from "@/components/LectureThumbnail"
import { youtubeThumbnailUrl } from "@/lib/youtube"

export const metadata: Metadata = { title: "Listening History" }

export default async function HistoryPage() {
  const session = await auth()
  if (!session?.user?.email) redirect("/login")

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  if (!user) redirect("/login")

  const history = await prisma.userHistory.findMany({
    where: { userId: user.id },
    orderBy: { playedAt: "desc" },
    take: 50,
    include: { lecture: { select: { id: true, title: true, mediaType: true, language: true, playlistId: true, thumbnail: true, url: true } } },
  })

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <PageHeader
        icon={History}
        eyebrow="Your journey"
        title="Listening History"
        description="Return to the teachings you have recently listened to or watched."
        crumbs={[{ label: "Home", href: "/" }, { label: "Profile", href: "/profile" }, { label: "Listening History" }]}
        meta={[{ label: `${history.length} ${history.length === 1 ? "entry" : "entries"}`, icon: History }]}
      />

      {history.length === 0 && (
        <div className="empty-state flex flex-col items-center gap-4 px-6 py-16 text-center">
            <span className="lecture-icon h-14 w-14 rounded-2xl"><History size={24} /></span>
            <div>
              <p className="font-serif text-lg font-semibold text-[var(--foreground)]">Your journey starts here</p>
              <p className="mt-1 text-sm">Start listening to build your history.</p>
            </div>
            <Link href="/audio" className="btn-gold inline-flex items-center gap-2 px-5 py-2 text-sm">
              <Headphones size={15} /> Browse Audio
            </Link>
        </div>
      )}

      {history.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
            {history.map((entry) => {
              const lecture = entry.lecture
              const href = lecture.playlistId
                ? `/${lecture.mediaType === "AUDIO" ? "audio" : "video"}/playlist/${lecture.playlistId}`
                : null
              const content = (
                <>
                  <span className="recent-thumb">
                    <LectureThumbnail
                      src={lecture.thumbnail || (lecture.mediaType === "VIDEO" ? youtubeThumbnailUrl(lecture.url) : null)}
                      alt=""
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 block text-sm font-semibold leading-snug text-[var(--foreground)]">{lecture.title}</span>
                    <span className="mt-1.5 block text-[11px] text-[var(--muted)]">
                      {lecture.language} · {lecture.mediaType === "AUDIO" ? "Audio" : "Video"} · {new Date(entry.playedAt).toLocaleDateString("en-IN", {
                        day: "numeric", month: "short", year: "numeric",
                      })}
                    </span>
                  </span>
                  {href && <ArrowUpRight size={16} className="favorite-go shrink-0" aria-hidden="true" />}
                </>
              )
              return href ? (
                <Link key={entry.id} href={href} aria-label={`Open ${lecture.title}`} className="recent-card">
                  {content}
                </Link>
              ) : (
                <div key={entry.id} className="recent-card">{content}</div>
              )
            })}
        </div>
      )}
    </div>
  )
}
