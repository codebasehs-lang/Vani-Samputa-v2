import type { Track } from "@/store/playerStore"

export function lectureToPlaylistTrack(
  lecture: { id: string; title: string; url: string; mediaType: "AUDIO" | "VIDEO"; duration: number | null; thumbnail: string | null },
  playlistId: string,
  playlistCoverUrl?: string | null,
): Track {
  return {
    id: lecture.id,
    title: lecture.title,
    url: lecture.mediaType === "AUDIO" ? `/api/audio/${lecture.id}` : lecture.url,
    mediaType: lecture.mediaType,
    duration: lecture.duration ?? undefined,
    thumbnail: lecture.thumbnail ?? undefined,
    playlistId,
    playlistCoverUrl: lecture.mediaType === "AUDIO" ? playlistCoverUrl || undefined : undefined,
  }
}
