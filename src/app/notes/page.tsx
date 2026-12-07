import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import type { Metadata } from "next"
import { NotesAccordion } from "@/components/NotesAccordion"
import { Bookmark, Headphones, NotebookPen, Video } from "lucide-react"
import Link from "next/link"
import { PageHeader } from "@/components/PageHeader"

export const metadata: Metadata = { title: "My Notes" }

export default async function NotesPage() {
  const session = await auth()
  if (!session?.user?.email) redirect("/login")

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  if (!user) redirect("/login")

  const notes = await prisma.userNote.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { lecture: { select: { id: true, title: true, mediaType: true } } },
  })

  // group notes by lecture, keeping most-recently-noted lecture first
  type NoteItem = (typeof notes)[number]
  const groups = Array.from(
    notes.reduce((map, note) => {
      const existing = map.get(note.lecture.id)
      if (existing) {
        existing.notes.push(note)
      } else {
        map.set(note.lecture.id, { lecture: note.lecture, notes: [note] })
      }
      return map
    }, new Map<string, { lecture: NoteItem["lecture"]; notes: NoteItem[] }>()).values(),
  )

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <PageHeader
        icon={NotebookPen}
        eyebrow="Your reflections"
        title="My Notes"
        description="Timestamped notes and reflections from the lectures you have saved."
        crumbs={[{ label: "Home", href: "/" }, { label: "Profile", href: "/profile" }, { label: "Notes" }]}
        meta={[
          { label: `${notes.length} ${notes.length === 1 ? "note" : "notes"}`, icon: Bookmark },
          { label: `${groups.length} ${groups.length === 1 ? "lecture" : "lectures"}`, icon: Headphones },
        ]}
      />

      {notes.length === 0 ? (
        <div className="empty-state flex flex-col items-center gap-4 px-6 py-16 text-center">
          <span className="lecture-icon h-14 w-14 rounded-2xl"><Bookmark size={24} /></span>
          <div>
            <p className="font-serif text-lg font-semibold text-[var(--foreground)]">No notes yet</p>
            <p className="mt-1 text-sm">Tap the bookmark icon while listening to add a timestamped note.</p>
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
      ) : (
        <NotesAccordion
          groups={groups.map((g) => ({
            lecture: g.lecture,
            notes: g.notes.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() })),
          }))}
        />
      )}
    </div>
  )
}

