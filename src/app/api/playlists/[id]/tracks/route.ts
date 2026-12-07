import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { lectureToPlaylistTrack } from "@/lib/playlistTrack"

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const playlist = await prisma.playlist.findUnique({
    where: { id },
    select: {
      id: true,
      coverUrl: true,
      lectures: {
        orderBy: { sortOrder: "asc" },
        select: { id: true, title: true, url: true, duration: true, mediaType: true, thumbnail: true },
      },
    },
  })
  if (!playlist) return NextResponse.json({ error: "Playlist not found" }, { status: 404 })

  return NextResponse.json(playlist.lectures.map((lecture) => lectureToPlaylistTrack(lecture, playlist.id, playlist.coverUrl)))
}
