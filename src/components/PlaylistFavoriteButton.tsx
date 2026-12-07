"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Heart } from "lucide-react"
import { toast } from "sonner"

export function PlaylistFavoriteButton({ playlistId, compact = false }: { playlistId: string; compact?: boolean }) {
  const { data: session } = useSession()
  const router = useRouter()
  const [favorited, setFavorited] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!session) return
    let active = true
    fetch("/api/playlist-favorites")
      .then((response) => {
        if (!response.ok) throw new Error("Could not load playlist favorites.")
        return response.json()
      })
      .then((ids: string[]) => {
        if (active) setFavorited(ids.includes(playlistId))
      })
      .catch(() => {
        if (active) toast.error("Could not load playlist favorites. Please try again.")
      })
    return () => { active = false }
  }, [session, playlistId])

  async function toggle() {
    if (!session) {
      router.push("/login")
      return
    }
    if (busy) return
    setBusy(true)
    try {
      const response = await fetch("/api/playlist-favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playlistId }),
      })
      if (!response.ok) throw new Error("Could not update playlist favorites.")
      const data: { favorited: boolean } = await response.json()
      setFavorited(data.favorited)
      router.refresh()
    } catch {
      toast.error("Could not update playlist favorites. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={favorited}
      aria-label={favorited ? "Remove playlist from favorites" : "Add playlist to favorites"}
      title={favorited ? "Remove playlist from favorites" : "Add playlist to favorites"}
      className={compact
        ? "icon-btn inline-flex items-center justify-center rounded-full bg-[var(--surface)]/90 p-2 shadow-sm disabled:opacity-40"
        : "chip inline-flex size-8 shrink-0 self-start items-center justify-center gap-2 text-sm font-semibold disabled:opacity-40 sm:size-auto sm:px-5 sm:py-2"}
      data-active={favorited}
    >
      <Heart size={16} fill={favorited ? "currentColor" : "none"} />
      {!compact && <span className="hidden sm:inline">{favorited ? "Saved" : "Favorite"}</span>}
    </button>
  )
}
