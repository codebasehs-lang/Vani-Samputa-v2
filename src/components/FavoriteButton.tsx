"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Heart } from "lucide-react"
import { toast } from "sonner"

export function FavoriteButton({ lectureId }: { lectureId: string }) {
  const { data: session } = useSession()
  const router = useRouter()
  const [favorited, setFavorited] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!session) return
    let active = true
    fetch("/api/favorites")
      .then((response) => {
        if (!response.ok) throw new Error("Could not load favorites.")
        return response.json()
      })
      .then((ids: string[]) => {
        if (active) setFavorited(ids.includes(lectureId))
      })
      .catch(() => {
        if (active) toast.error("Could not load favorites. Please try again.")
      })
    return () => { active = false }
  }, [session, lectureId])

  async function toggle() {
    if (!session || busy) return
    setBusy(true)
    try {
      const response = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lectureId }),
      })
      if (!response.ok) throw new Error("Could not update favorites.")
      const data: { favorited: boolean } = await response.json()
      setFavorited(data.favorited)
      router.refresh()
    } catch {
      toast.error("Could not update favorites. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  if (!session) return null

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={favorited}
      aria-label={favorited ? "Remove from favorites" : "Add to favorites"}
      className="p-1.5 transition-colors disabled:opacity-40"
    >
      <Heart
        size={18}
        fill={favorited ? "#E8A4C8" : "none"}
        style={{ color: favorited ? "#E8A4C8" : "var(--muted)" }}
      />
    </button>
  )
}
