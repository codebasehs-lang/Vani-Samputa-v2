import { NextRequest, NextResponse } from "next/server"
import { requireAdmin } from "@/lib/adminAuth"
import { prisma } from "@/lib/prisma"
import { validateCategories } from "@/lib/categories"
import { validPlaylistCoverUrl } from "@/lib/playlistCovers"

// Public listing pages (video/[language], audio/[language], homepage) group
// playlists by Playlist.categories — editing a Lecture's category never changes
// which section its parent playlist appears under. This route lets admins edit
// the playlist's own category assignment directly.
export async function GET() {
  const guard = await requireAdmin()
  if (guard.response) return guard.response

  const playlists = await prisma.playlist.findMany({
    orderBy: [{ language: "asc" }, { title: "asc" }],
    include: {
      categories: { select: { name: true } },
      _count: { select: { lectures: true } },
    },
  })
  return NextResponse.json(playlists)
}

export async function PATCH(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response

  const { id, title, categories, coverUrl } = await req.json() as { id?: string; title?: string; categories?: string[]; coverUrl?: string | null }
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 })

  if (title === undefined && categories === undefined && coverUrl === undefined) {
    return NextResponse.json({ error: "No changes provided" }, { status: 400 })
  }
  const trimmedTitle = typeof title === "string" ? title.trim() : undefined
  if (title !== undefined && (!trimmedTitle || trimmedTitle.length > 191)) {
    return NextResponse.json({ error: "Playlist name is required (up to 191 characters)." }, { status: 400 })
  }
  if (coverUrl !== undefined && coverUrl !== null && (typeof coverUrl !== "string" || !validPlaylistCoverUrl(coverUrl.trim()))) {
    return NextResponse.json({ error: "Enter a valid HTTP(S) URL or local image path (up to 255 characters)." }, { status: 400 })
  }

  let categoryNames: string[] | undefined
  if (categories !== undefined) {
    if (!Array.isArray(categories) || categories.some((name) => typeof name !== "string")) {
      return NextResponse.json({ error: "Invalid tags" }, { status: 400 })
    }
    categoryNames = [...new Set(categories.map((name) => name.trim()).filter(Boolean))]
    const missing = await validateCategories(categoryNames)
    if (missing.length) {
      return NextResponse.json({ error: `Add these tags first from Admin -> Tags: ${missing.join(", ")}` }, { status: 400 })
    }
  }
  const playlist = await prisma.playlist.update({
    where: { id },
    data: {
      ...(trimmedTitle ? { title: trimmedTitle } : {}),
      ...(categoryNames ? {
        category: categoryNames[0] ?? "General",
        categories: { set: categoryNames.map((name) => ({ name })) },
      } : {}),
      ...(coverUrl !== undefined ? { coverUrl: coverUrl?.trim() || null } : {}),
    },
    include: { categories: { select: { name: true } }, _count: { select: { lectures: true } } },
  })
  return NextResponse.json(playlist)
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response

  const id = req.nextUrl.searchParams.get("id")?.trim()
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 })

  try {
    const result = await prisma.$transaction(async (tx) => {
      const playlist = await tx.playlist.findUnique({ where: { id }, select: { id: true } })
      if (!playlist) return null

      // The existing foreign key uses SetNull, so explicitly delete children first.
      const lectures = await tx.lecture.deleteMany({ where: { playlistId: id } })
      await tx.playlist.delete({ where: { id } })
      return { deletedLectures: lectures.count }
    }, { isolationLevel: "Serializable" })

    if (!result) {
      return NextResponse.json({ error: "Playlist not found" }, { status: 404 })
    }
    return NextResponse.json({ ok: true, ...result })
  } catch (error) {
    console.error("Failed to delete playlist and its lectures:", error)
    return NextResponse.json({ error: "Could not delete the playlist and its lectures." }, { status: 500 })
  }
}
