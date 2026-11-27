import { randomUUID } from "node:crypto"
import { mkdir, unlink, writeFile } from "node:fs/promises"
import path from "node:path"
import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/adminAuth"
import { prisma } from "@/lib/prisma"
import { MAX_PLAYLIST_COVER_SIZE, playlistCoverImageType, playlistCoverSlug } from "@/lib/playlistCovers"

export async function POST(request: Request) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response

  const form = await request.formData()
  const id = form.get("id")
  const image = form.get("image")
  if (typeof id !== "string" || !id.trim() || !(image instanceof File)) {
    return NextResponse.json({ error: "Select a playlist and an image." }, { status: 400 })
  }
  if (!image.size || image.size > MAX_PLAYLIST_COVER_SIZE) {
    return NextResponse.json({ error: "The image must be no larger than 2 MB." }, { status: 400 })
  }
  const bytes = Buffer.from(await image.arrayBuffer())
  const extension = playlistCoverImageType(bytes)
  if (!extension) {
    return NextResponse.json({ error: "Choose a JPEG, PNG, or WebP image." }, { status: 400 })
  }

  const playlist = await prisma.playlist.findUnique({ where: { id }, select: { id: true, title: true, language: true } })
  if (!playlist) return NextResponse.json({ error: "Playlist not found." }, { status: 404 })

  const language = playlistCoverSlug(playlist.language)
  const filename = `${playlistCoverSlug(playlist.title)}-${playlistCoverSlug(playlist.id)}-${randomUUID()}.${extension}`
  const directory = path.join(process.cwd(), "public", "playlists", language)
  const file = path.join(directory, filename)
  try {
    await mkdir(directory, { recursive: true })
    await writeFile(file, bytes, { flag: "wx" })
  } catch (error) {
    console.error("Could not save playlist cover:", error)
    return NextResponse.json({ error: "Could not save the image. The server needs a writable, persistent public folder." }, { status: 500 })
  }

  try {
    const updated = await prisma.playlist.update({
      where: { id },
      data: { coverUrl: `/api/playlist-covers/${language}/${filename}` },
      include: { categories: { select: { name: true } }, _count: { select: { lectures: true } } },
    })
    return NextResponse.json(updated)
  } catch (error) {
    try {
      await unlink(file)
    } catch (cleanupError) {
      console.error("Could not remove unused playlist cover:", cleanupError)
    }
    console.error("Could not update playlist cover:", error)
    return NextResponse.json({ error: "Could not update the playlist thumbnail." }, { status: 500 })
  }
}
