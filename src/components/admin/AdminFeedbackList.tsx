"use client"

import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { ADMIN_COLORS, adminGradient } from "@/lib/adminColors"
import { feedbackAdminHref, feedbackCategoryLabel, feedbackPublicHref, formatFeedbackTime } from "@/lib/lectureFeedback"
import { CheckCircle2, Clapperboard, ExternalLink, Inbox, Mic, Pencil, RotateCcw, Trash2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

export type AdminFeedbackItem = {
  id: string
  category: string
  message: string
  positionS: number | null
  status: "OPEN" | "RESOLVED"
  createdAt: string
  user: { name: string | null; email: string }
  lecture: {
    id: string
    title: string
    mediaType: "AUDIO" | "VIDEO"
    language: string
    playlistId: string | null
    playlist: { title: string } | null
  }
}

export function AdminFeedbackList({ items, emptyLabel }: { items: AdminFeedbackItem[]; emptyLabel: string }) {
  const router = useRouter()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<AdminFeedbackItem | null>(null)

  async function setStatus(item: AdminFeedbackItem, status: AdminFeedbackItem["status"]) {
    setBusyId(item.id)
    try {
      const response = await fetch("/api/admin/feedback", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, status }),
      })
      if (!response.ok) throw new Error()
      toast.success(status === "RESOLVED" ? "Marked as resolved." : "Reopened.")
      router.refresh()
    } catch {
      toast.error("Could not update feedback.")
    } finally {
      setBusyId(null)
    }
  }

  async function remove() {
    if (!deleting) return
    setBusyId(deleting.id)
    try {
      const response = await fetch(`/api/admin/feedback?id=${encodeURIComponent(deleting.id)}`, { method: "DELETE" })
      if (!response.ok) throw new Error()
      toast.success("Feedback deleted.")
      setDeleting(null)
      router.refresh()
    } catch {
      toast.error("Could not delete feedback.")
    } finally {
      setBusyId(null)
    }
  }

  if (items.length === 0) {
    return (
      <div className="admin-panel flex flex-col items-center gap-3 px-4 py-12 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full text-white" style={{ background: adminGradient(ADMIN_COLORS.feedback) }}>
          <Inbox size={22} strokeWidth={1.5} />
        </span>
        <p className="text-sm font-medium text-[var(--foreground)]">{emptyLabel}</p>
        <p className="text-xs text-[var(--muted)]">Listeners can send feedback from the Feedback button on any audio or video lecture.</p>
      </div>
    )
  }

  return (
    <>
      <ul className="space-y-3">
        {items.map((item) => {
          const { lecture } = item
          const isAudio = lecture.mediaType === "AUDIO"
          const publicHref = feedbackPublicHref(lecture, item.positionS)
          const busy = busyId === item.id
          return (
            <li key={item.id} className="admin-panel p-4 sm:p-5" data-status={item.status}>
              <div className="flex flex-wrap items-start gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
                  style={{ background: adminGradient(isAudio ? ADMIN_COLORS.articles : ADMIN_COLORS.dashboard) }}
                  aria-hidden="true"
                >
                  {isAudio ? <Mic size={15} strokeWidth={1.75} /> : <Clapperboard size={15} strokeWidth={1.75} />}
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={feedbackAdminHref(lecture)} className="font-semibold text-[var(--foreground)] hover:text-[var(--accent)] hover:underline">
                    {lecture.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    {isAudio ? "Audio" : "Video"} · {lecture.language} · {lecture.playlist ? `Playlist: ${lecture.playlist.title}` : "Not in a playlist"}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${item.status === "OPEN"
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    }`}
                >
                  {item.status === "OPEN" ? "Open" : "Resolved"}
                </span>
              </div>

              <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                <p className="mb-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: ADMIN_COLORS.feedback }}>
                  <span>{feedbackCategoryLabel(item.category)}</span>
                  {item.positionS != null && <span className="text-[var(--muted)]">at {formatFeedbackTime(item.positionS)}</span>}
                </p>
                <p className="whitespace-pre-wrap break-words text-sm text-[var(--foreground)]">{item.message}</p>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[var(--muted)]">
                  From <span className="font-medium text-[var(--foreground)]">{item.user.name || item.user.email}</span>
                  {item.user.name && <> ({item.user.email})</>} · {new Date(item.createdAt).toLocaleString()}
                </p>
                <div className="flex flex-wrap items-center gap-1">
                  <Link
                    href={feedbackAdminHref(lecture)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <Pencil size={13} /> {lecture.playlistId ? "Open in playlist" : "Open lecture"}
                  </Link>
                  {publicHref && (
                    <a
                      href={publicHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--muted)] hover:bg-[var(--accent)]/10 hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <ExternalLink size={13} /> View on site
                    </a>
                  )}
                  {item.status === "OPEN" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void setStatus(item, "RESOLVED")}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-40 dark:text-emerald-400"
                    >
                      <CheckCircle2 size={13} /> Mark resolved
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void setStatus(item, "OPEN")}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--muted)] hover:bg-[var(--accent)]/10 hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-40"
                    >
                      <RotateCcw size={13} /> Reopen
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDeleting(item)}
                    aria-label={`Delete feedback on ${lecture.title}`}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-40"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this feedback?"
        description="The listener's message will be removed permanently. Use Mark resolved instead to keep a record."
        confirmLabel="Delete"
        danger
        busy={busyId !== null}
        onConfirm={() => void remove()}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}
