export const FEEDBACK_CATEGORIES = [
  { value: "details", label: "Title, date or place" },
  { value: "media", label: "Audio / video quality" },
  { value: "transcript", label: "Transcript" },
  { value: "playlist", label: "Wrong playlist or order" },
  { value: "other", label: "Other suggestion" },
] as const

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]["value"]

export const FEEDBACK_MESSAGE_MIN = 5
export const FEEDBACK_MESSAGE_MAX = 2000

export function feedbackCategoryLabel(value: string) {
  return FEEDBACK_CATEGORIES.find((c) => c.value === value)?.label ?? "Other suggestion"
}

export type FeedbackInput = {
  lectureId: string
  category: FeedbackCategory
  message: string
  positionS: number | null
}

export function parseFeedbackInput(body: unknown): { data: FeedbackInput } | { error: string } {
  const input = (body ?? {}) as Record<string, unknown>
  const lectureId = typeof input.lectureId === "string" ? input.lectureId.trim() : ""
  if (!lectureId) return { error: "Missing lecture." }

  const category = FEEDBACK_CATEGORIES.find((c) => c.value === input.category)?.value
  if (!category) return { error: "Please choose what the feedback is about." }

  const message = typeof input.message === "string" ? input.message.trim() : ""
  if (message.length < FEEDBACK_MESSAGE_MIN) return { error: "Please write a few words about the issue." }
  if (message.length > FEEDBACK_MESSAGE_MAX) return { error: `Please keep feedback under ${FEEDBACK_MESSAGE_MAX} characters.` }

  const position = Number(input.positionS)
  const positionS = input.positionS == null || !Number.isFinite(position) || position < 0 ? null : Math.floor(position)

  return { data: { lectureId, category, message, positionS } }
}

type LectureLink = { id: string; mediaType: string; playlistId: string | null }

// Lectures inside a playlist are managed from the admin playlist page; standalone ones from the lectures table.
export function feedbackAdminHref(lecture: LectureLink) {
  return lecture.playlistId
    ? `/admin/playlists?playlist=${encodeURIComponent(lecture.playlistId)}&lecture=${encodeURIComponent(lecture.id)}`
    : `/admin/lectures?lecture=${encodeURIComponent(lecture.id)}`
}

export function feedbackPublicHref(lecture: LectureLink, positionS?: number | null) {
  if (!lecture.playlistId) return null
  const isAudio = lecture.mediaType === "AUDIO"
  const params = new URLSearchParams({ [isAudio ? "lecture" : "video"]: lecture.id })
  if (positionS) params.set("t", String(positionS))
  return `/${isAudio ? "audio" : "video"}/playlist/${encodeURIComponent(lecture.playlistId)}?${params}`
}

export function formatFeedbackTime(seconds: number) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = String(seconds % 60).padStart(2, "0")
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`
}
