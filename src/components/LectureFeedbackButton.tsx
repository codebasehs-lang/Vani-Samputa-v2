"use client"

import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_MESSAGE_MIN,
  formatFeedbackTime,
  type FeedbackCategory,
} from "@/lib/lectureFeedback"
import { usePlayerStore } from "@/store/playerStore"
import { CheckCircle2, MessageSquareWarning, X } from "lucide-react"
import { useSession } from "next-auth/react"
import Link from "next/link"
import { useCallback, useEffect, useId, useRef, useState } from "react"
import { createPortal } from "react-dom"

type Props = {
  lectureId: string
  lectureTitle: string
  className?: string
}

export function LectureFeedbackButton({ lectureId, lectureTitle, className = "chip flex items-center gap-1.5 px-3 py-1.5 text-xs" }: Props) {
  const [open, setOpen] = useState(false)
  const [positionS, setPositionS] = useState(0)
  const close = useCallback(() => setOpen(false), [])

  function openDialog() {
    const { currentTrack, positionS } = usePlayerStore.getState()
    setPositionS(currentTrack?.id === lectureId ? Math.floor(positionS) : 0)
    setOpen(true)
  }

  return (
    <>
      <button type="button" onClick={openDialog} className={className} title="Suggest a correction for this lecture" aria-haspopup="dialog">
        <MessageSquareWarning size={14} aria-hidden="true" /> Feedback
      </button>
      {open && createPortal(
        <FeedbackDialog
          lectureId={lectureId}
          lectureTitle={lectureTitle}
          positionS={positionS}
          onClose={close}
        />,
        document.body,
      )}
    </>
  )
}

function FeedbackDialog({ lectureId, lectureTitle, positionS, onClose }: {
  lectureId: string
  lectureTitle: string
  positionS: number
  onClose: () => void
}) {
  const { status } = useSession()
  const titleId = useId()
  const messageId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const [category, setCategory] = useState<FeedbackCategory | "">("")
  const [message, setMessage] = useState("")
  const [includeTime, setIncludeTime] = useState(positionS > 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [sent, setSent] = useState(false)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("keydown", onKeyDown)
      previous?.focus()
    }
  }, [onClose])

  useEffect(() => {
    const target = sent ? "button.btn-accent" : "input, textarea, a.btn-accent"
    panelRef.current?.querySelector<HTMLElement>(target)?.focus()
  }, [status, sent])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (busy) return
    if (!category) return setError("Please choose what the feedback is about.")
    if (message.trim().length < FEEDBACK_MESSAGE_MIN) return setError("Please write a few words about the issue.")
    setBusy(true)
    setError("")
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lectureId, category, message, positionS: includeTime ? positionS : null }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(data.error ?? "Could not send feedback. Please try again.")
      }
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send feedback. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  const loginHref = typeof window === "undefined"
    ? "/login"
    : `/login?callbackUrl=${encodeURIComponent(window.location.pathname + window.location.search)}`

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center p-3 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div ref={panelRef} className="surface-panel surface-pastel relative max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto overscroll-contain p-5 shadow-2xl sm:p-6">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 rounded-full p-1.5 text-[var(--muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]">
          <X size={18} />
        </button>
        <h2 id={titleId} className="pr-8 text-lg font-semibold text-[var(--foreground)]">Help us improve this lecture</h2>
        <p className="mt-1 line-clamp-2 text-sm text-[var(--muted)]">{lectureTitle}</p>

        {sent ? (
          <div className="mt-6 flex flex-col items-center gap-3 text-center" role="status">
            <CheckCircle2 size={40} className="text-emerald-600" aria-hidden="true" />
            <p className="font-medium text-[var(--foreground)]">Thank you for your feedback!</p>
            <p className="text-sm text-[var(--muted)]">Our team will review it and correct the lecture if needed.</p>
            <button type="button" onClick={onClose} className="btn-accent mt-2 px-5 py-2 text-sm">Close</button>
          </div>
        ) : status === "loading" ? (
          <p role="status" className="mt-6 text-sm text-[var(--muted)]">Loading…</p>
        ) : status !== "authenticated" ? (
          <div className="mt-6 flex flex-col items-center gap-3 text-center">
            <p className="text-sm text-[var(--foreground)]">Please sign in to suggest a correction or share feedback on this lecture.</p>
            <Link href={loginHref} onClick={() => { onClose(); usePlayerStore.getState().closeFullScreen() }} className="btn-accent px-5 py-2 text-sm">Sign in</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
            <p className="text-sm text-[var(--foreground)]">
              Spotted a wrong title, date or place, a sound problem, or a transcript mistake? Let us know and we&apos;ll fix it.
            </p>
            <fieldset>
              <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">What is it about?</legend>
              <div className="flex flex-wrap gap-2">
                {FEEDBACK_CATEGORIES.map((option) => (
                  <label key={option.value} className="chip flex cursor-pointer items-center px-3 py-1.5 text-xs has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--accent)]" data-active={category === option.value ? "true" : undefined}>
                    <input
                      type="radio"
                      name="feedback-category"
                      value={option.value}
                      checked={category === option.value}
                      onChange={() => setCategory(option.value)}
                      className="sr-only"
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor={messageId} className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Your suggestion</label>
              <textarea
                id={messageId}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={FEEDBACK_MESSAGE_MAX}
                rows={5}
                placeholder="e.g. The place should be Vrindavan, not Mayapur."
                className="field-textarea w-full resize-y px-3 py-2 text-sm"
              />
              <p className="mt-1 text-right text-[11px] text-[var(--muted)]">{message.length}/{FEEDBACK_MESSAGE_MAX}</p>
            </div>
            {positionS > 0 && (
              <label className="flex items-center gap-2 text-sm text-[var(--foreground)]">
                <input type="checkbox" checked={includeTime} onChange={(e) => setIncludeTime(e.target.checked)} className="accent-[var(--accent)]" />
                Mention the current time ({formatFeedbackTime(positionS)})
              </label>
            )}
            {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="chip px-4 py-2 text-sm">Cancel</button>
              <button type="submit" disabled={busy} className="btn-accent px-5 py-2 text-sm disabled:opacity-60">
                {busy ? "Sending…" : "Send feedback"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
