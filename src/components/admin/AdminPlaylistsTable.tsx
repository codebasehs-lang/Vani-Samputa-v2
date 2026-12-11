"use client"

import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { PlaylistLectures } from "@/components/admin/PlaylistLectures"
import { LectureThumbnail } from "@/components/LectureThumbnail"
import { Check, CheckCircle2, ChevronDown, ImageIcon, ImagePlus, Link2, Pencil, Trash2, UploadCloud, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { Fragment, useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

type Playlist = {
  id: string
  title: string
  language: string
  mediaType: string
  coverUrl: string | null
  categories: { name: string }[]
  _count: { lectures: number }
}

const PLAYLIST_COVER_TARGET_SIZE = 900 * 1024
const PLAYLIST_COVER_MAX_SOURCE_SIZE = 10 * 1024 * 1024
const PLAYLIST_COVER_MAX_DIMENSION = 1600

async function optimizePlaylistCover(file: File): Promise<File> {
  if (file.size <= PLAYLIST_COVER_TARGET_SIZE) return file

  const bitmap = await createImageBitmap(file)
  try {
    let scale = Math.min(1, PLAYLIST_COVER_MAX_DIMENSION / Math.max(bitmap.width, bitmap.height))
    const qualities = [0.88, 0.82, 0.76, 0.7, 0.64]

    for (const quality of qualities) {
      const canvas = document.createElement("canvas")
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      const context = canvas.getContext("2d")
      if (!context) throw new Error("Could not process this image in your browser.")

      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality))
      if (!blob || blob.type !== "image/webp") {
        throw new Error("Your browser could not compress this image. Try a WebP, JPEG, or PNG file.")
      }
      if (blob.size <= PLAYLIST_COVER_TARGET_SIZE) {
        const baseName = file.name.replace(/\.[^.]+$/, "") || "playlist-cover"
        return new File([blob], `${baseName}.webp`, { type: blob.type, lastModified: file.lastModified })
      }

      scale *= 0.82
    }

    throw new Error("Could not reduce this image below 900 KB. Try a smaller image.")
  } finally {
    bitmap.close()
  }
}

export function AdminPlaylistsTable({ focusPlaylistId, focusLectureId }: { focusPlaylistId?: string; focusLectureId?: string } = {}) {
  const [loading, setLoading] = useState(true)
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [availableCategories, setAvailableCategories] = useState<string[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [language, setLanguage] = useState("")
  const [mediaType, setMediaType] = useState("")
  const [category, setCategory] = useState("")
  const [thumbnail, setThumbnail] = useState("")
  const [deleting, setDeleting] = useState<Playlist | null>(null)
  const [editingCover, setEditingCover] = useState<Playlist | null>(null)
  const [busy, setBusy] = useState(false)
  const [expanded, setExpanded] = useState<Set<string>>(new Set(focusPlaylistId ? [focusPlaylistId] : []))
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState("")

  const updateLectureCount = useCallback((id: string, count: number) => {
    setPlaylists((current) => current.map((playlist) => playlist.id === id
      ? { ...playlist, _count: { lectures: count } }
      : playlist
    ))
  }, [])

  function toggleExpanded(id: string) {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const [playlistResponse, categoryResponse] = await Promise.all([
          fetch("/api/admin/playlists", { signal: controller.signal }),
          fetch("/api/admin/categories", { signal: controller.signal }),
        ])
        if (!playlistResponse.ok || !categoryResponse.ok) {
          throw new Error("Could not load playlists and tags. Please reload to try again.")
        }
        const playlistData: Playlist[] = await playlistResponse.json()
        const categoryData: { name: string }[] = await categoryResponse.json()
        if (controller.signal.aborted) return
        setPlaylists(playlistData)
        setAvailableCategories(categoryData.map((c) => c.name))
      } catch (error) {
        if (controller.signal.aborted) return
        setLoadError(error instanceof Error ? error.message : "Could not load playlists.")
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [])

  async function updateCategories(id: string, categories: string[]) {
    if (busy) return
    setBusy(true)
    try {
      const response = await fetch("/api/admin/playlists", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, categories }),
      })
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error ?? "Could not update playlist tags.")
      }
      const updated: Playlist = await response.json()
      setPlaylists((current) => current.map((pl) => pl.id === id ? updated : pl))
      toast.success("Playlist tags updated.")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update playlist tags.")
    } finally {
      setBusy(false)
    }
  }

  function startRename(playlist: Playlist) {
    setRenamingId(playlist.id)
    setRenameValue(playlist.title)
  }

  async function saveRename(playlist: Playlist) {
    const title = renameValue.trim()
    if (busy) return
    if (!title) {
      toast.error("Playlist name cannot be empty.")
      return
    }
    if (title === playlist.title) {
      setRenamingId(null)
      return
    }
    setBusy(true)
    try {
      const response = await fetch("/api/admin/playlists", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: playlist.id, title }),
      })
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error ?? "Could not rename playlist.")
      }
      const updated: Playlist = await response.json()
      setPlaylists((current) => current.map((pl) => pl.id === playlist.id ? updated : pl))
      setRenamingId(null)
      toast.success("Playlist renamed.")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not rename playlist.")
    } finally {
      setBusy(false)
    }
  }

  async function deletePlaylist() {
    if (!deleting || busy) return
    setBusy(true)
    try {
      const response = await fetch(`/api/admin/playlists?id=${encodeURIComponent(deleting.id)}`, {
        method: "DELETE",
      })
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error ?? "Could not delete playlist.")
      }
      const data: { deletedLectures: number } = await response.json()
      setPlaylists((current) => current.filter((pl) => pl.id !== deleting.id))
      setDeleting(null)
      toast.success(`Playlist and ${data.deletedLectures} associated lecture${data.deletedLectures === 1 ? "" : "s"} deleted.`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete playlist.")
    } finally {
      setBusy(false)
    }
  }

  function addCategory(playlist: Playlist, name: string) {
    if (!name || playlist.categories.some((c) => c.name === name)) return
    void updateCategories(playlist.id, [...playlist.categories.map((c) => c.name), name])
  }

  function removeCategory(playlist: Playlist, name: string) {
    void updateCategories(playlist.id, playlist.categories.map((c) => c.name).filter((c) => c !== name))
  }

  if (loading) return <p className="text-sm text-[var(--muted)]">Loading playlists...</p>
  if (loadError) return <p role="alert" className="text-sm text-red-500">{loadError}</p>

  const languages = [...new Set(playlists.map((playlist) => playlist.language))].sort()
  const categoryNames = [...new Set([
    ...availableCategories,
    ...playlists.flatMap((playlist) => playlist.categories.map((c) => c.name)),
  ])].sort()
  const query = search.trim().toLocaleLowerCase()
  const filteredPlaylists = playlists.filter((playlist) =>
    (!query || playlist.title.toLocaleLowerCase().includes(query)) &&
    (!language || playlist.language === language) &&
    (!mediaType || playlist.mediaType === mediaType) &&
    (!thumbnail || Boolean(playlist.coverUrl?.trim()) === (thumbnail === "with")) &&
    (!category || (category === "__uncategorized__"
      ? playlist.categories.length === 0
      : playlist.categories.some((c) => c.name === category)))
  )
  const hasFilters = Boolean(search || language || mediaType || category || thumbnail)

  return (
    <>
      <div className="admin-panel mb-4 p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <label className="min-w-0 text-xs font-medium text-[var(--muted)]">
            Search playlists
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title..."
              className="admin-input mt-1.5 w-full px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs font-medium text-[var(--muted)]">
            Language
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className="admin-select mt-1.5 w-full px-3 py-2 text-sm">
              <option value="">All languages</option>
              {languages.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-[var(--muted)]">
            Media type
            <select value={mediaType} onChange={(e) => setMediaType(e.target.value)} className="admin-select mt-1.5 w-full px-3 py-2 text-sm">
              <option value="">All types</option>
              <option value="AUDIO">Audio</option>
              <option value="VIDEO">Video</option>
            </select>
          </label>
          <label className="text-xs font-medium text-[var(--muted)]">
            Tags
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="admin-select mt-1.5 w-full px-3 py-2 text-sm">
              <option value="">All tags</option>
              <option value="__uncategorized__">No tags</option>
              {categoryNames.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-[var(--muted)]">
            Thumbnail
            <select value={thumbnail} onChange={(e) => setThumbnail(e.target.value)} className="admin-select mt-1.5 w-full px-3 py-2 text-sm">
              <option value="">All thumbnails</option>
              <option value="with">With thumbnail</option>
              <option value="without">Without thumbnail</option>
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="text-xs text-[var(--muted)]">
            Showing {filteredPlaylists.length} of {playlists.length} playlists
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => { setSearch(""); setLanguage(""); setMediaType(""); setCategory(""); setThumbnail("") }}
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>
      <div role="region" aria-label="Playlists table" tabIndex={0} className="admin-panel max-w-full overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]">
        <table className="min-w-[900px] w-full text-sm">
          <thead className="bg-[var(--surface)]">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Title</th>
              <th className="w-24 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Language</th>
              <th className="w-20 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Type</th>
              <th className="w-20 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Lectures</th>
              <th className="min-w-[320px] px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Tags</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {!filteredPlaylists.length && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-[var(--muted)]">
                  {playlists.length ? "No playlists match your filters." : "No playlists yet."}
                </td>
              </tr>
            )}
            {filteredPlaylists.map((playlist) => (
              <Fragment key={playlist.id}>
                <tr>
                  <td className="max-w-xs px-4 py-3 font-medium text-[var(--foreground)]">
                    {renamingId === playlist.id ? (
                      <form
                        className="flex items-center gap-1"
                        onSubmit={(e) => { e.preventDefault(); void saveRename(playlist) }}
                      >
                        <input
                          autoFocus
                          value={renameValue}
                          maxLength={191}
                          disabled={busy}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Escape") setRenamingId(null) }}
                          aria-label={`New name for ${playlist.title}`}
                          className="admin-input min-w-0 flex-1 px-2 py-1 text-sm"
                        />
                        <button
                          type="submit"
                          disabled={busy}
                          aria-label="Save playlist name"
                          className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-500/10 disabled:opacity-40"
                        >
                          <Check size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setRenamingId(null)}
                          aria-label="Cancel rename"
                          className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--accent)]/10 disabled:opacity-40"
                        >
                          <X size={14} />
                        </button>
                      </form>
                    ) : (
                      <div className="group flex items-center gap-1">
                        <span className="truncate" title={playlist.title}>{playlist.title}</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => startRename(playlist)}
                          aria-label={`Rename playlist ${playlist.title}`}
                          title="Edit name"
                          className="shrink-0 rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--accent)]/10 hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-40"
                        >
                          <Pencil size={13} />
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[var(--muted)]">{playlist.language}</td>
                  <td className="px-4 py-3 text-[var(--muted)]">{playlist.mediaType}</td>
                  <td className="px-4 py-3 text-[var(--muted)]">{playlist._count.lectures}</td>
                  <td className="px-4 py-3">
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {playlist.categories.map((c) => (
                        <span key={c.name} className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)]/10 px-2.5 py-1 text-xs font-medium text-[var(--accent)]">
                          {c.name}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => removeCategory(playlist, c.name)}
                            aria-label={`Remove ${c.name} from ${playlist.title}`}
                            className="rounded-full p-0.5 hover:bg-[var(--accent)]/20 disabled:opacity-40"
                          >
                            <X size={11} strokeWidth={2} />
                          </button>
                        </span>
                      ))}
                      {!playlist.categories.length && <span className="text-xs text-[var(--muted)]">No tags</span>}
                    </div>
                    <select
                      value=""
                      disabled={busy}
                      aria-label={`Add a tag to ${playlist.title}`}
                      onChange={(e) => addCategory(playlist, e.target.value)}
                      className="admin-select w-full max-w-[220px] px-3 py-1.5 text-xs disabled:opacity-40"
                    >
                      <option value="">Add a tag...</option>
                      {availableCategories.filter((name) => !playlist.categories.some((c) => c.name === name)).map((name) => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setEditingCover(playlist)}
                      aria-label={`Edit thumbnail for ${playlist.title}`}
                      title={playlist.coverUrl?.trim() ? "Custom thumbnail is set" : "No custom thumbnail"}
                      className={`mb-1 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${playlist.coverUrl?.trim() ? "bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400" : "text-[var(--accent)] hover:bg-[var(--accent)]/10"}`}
                    >
                      {playlist.coverUrl?.trim() ? (
                        <><CheckCircle2 size={14} aria-hidden="true" /> Thumbnail set</>
                      ) : (
                        <><ImagePlus size={14} aria-hidden="true" /> Add thumbnail</>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleExpanded(playlist.id)}
                      aria-expanded={expanded.has(playlist.id)}
                      aria-controls={`playlist-lectures-${playlist.id}`}
                      aria-label={`${expanded.has(playlist.id) ? "Collapse" : "Expand"} lectures in ${playlist.title}`}
                      className="mb-1 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <ChevronDown size={14} className={expanded.has(playlist.id) ? "rotate-180" : ""} />
                      {expanded.has(playlist.id) ? "Collapse" : "Expand"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDeleting(playlist)}
                      aria-label={`Delete playlist ${playlist.title}`}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-40"
                    >
                      <Trash2 size={14} strokeWidth={1.75} /> Delete
                    </button>
                  </td>
                </tr>
                {expanded.has(playlist.id) && (
                  <tr>
                    <td colSpan={6} className="bg-[var(--surface)]">
                      <PlaylistLectures
                        playlist={playlist}
                        onCountChange={updateLectureCount}
                        focusLectureId={playlist.id === focusPlaylistId ? focusLectureId : undefined}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {editingCover && (
        <PlaylistCoverEditor
          playlist={editingCover}
          onClose={() => setEditingCover(null)}
          onSaved={(updated) => {
            setPlaylists((current) => current.map((pl) => pl.id === updated.id ? updated : pl))
            setEditingCover(null)
          }}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete playlist and its lectures?"
        description={deleting
          ? `Deleting "${deleting.title}" permanently deletes this playlist and all its associated lectures (currently ${deleting._count.lectures}), including their saved notes, favorites, history, and progress. This cannot be undone.`
          : undefined}
        confirmLabel="Delete playlist"
        danger
        busy={busy}
        onConfirm={() => void deletePlaylist()}
        onCancel={() => { if (!busy) setDeleting(null) }}
      />
    </>
  )
}

function PlaylistCoverEditor({ playlist, onClose, onSaved }: {
  playlist: Playlist
  onClose: () => void
  onSaved: (playlist: Playlist) => void
}) {
  const router = useRouter()
  const [url, setUrl] = useState(playlist.coverUrl ?? "")
  const [image, setImage] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [mode, setMode] = useState<"upload" | "url">("upload")
  const [busy, setBusy] = useState(false)
  const [compressing, setCompressing] = useState(false)
  const [error, setError] = useState("")
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy && !compressing) onClose()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [busy, compressing, onClose])

  function openImagePicker() {
    if (busy || compressing) return
    setMode("upload")
    setError("")
    fileInput.current?.click()
  }

  async function chooseImage(file: File | null) {
    if (!file || busy || compressing) return
    setError("")
    setImage(null)
    setPreviewUrl(null)
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) &&
      (file.type !== "" || !/\.(jpe?g|png|webp)$/i.test(file.name))) {
      setError("Choose a JPEG, PNG, or WebP image.")
      return
    }
    if (file.size > PLAYLIST_COVER_MAX_SOURCE_SIZE) {
      setError("Choose an image no larger than 10 MB.")
      setImage(null)
      setPreviewUrl(null)
      return
    }
    setCompressing(file.size > PLAYLIST_COVER_TARGET_SIZE)
    try {
      const optimized = await optimizePlaylistCover(file)
      setImage(optimized)
      setPreviewUrl(URL.createObjectURL(optimized))
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not process this image.")
    } finally {
      setCompressing(false)
    }
  }

  async function save() {
    if (busy || compressing) return
    if (mode === "upload" && !image) {
      setError("Choose an image to upload.")
      return
    }
    setBusy(true)
    setError("")
    try {
      let response: Response
      if (mode === "upload" && image) {
        const form = new FormData()
        form.set("id", playlist.id)
        form.set("image", image)
        response = await fetch("/api/admin/playlists/cover", { method: "POST", body: form })
      } else {
        response = await fetch("/api/admin/playlists", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: playlist.id, coverUrl: url.trim() || null }),
        })
      }
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error ?? "Could not save the thumbnail.")
      }
      const updated: Playlist = await response.json()
      onSaved(updated)
      router.refresh()
      toast.success("Playlist thumbnail updated.")
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the thumbnail.")
    } finally {
      setBusy(false)
    }
  }

  const preview = mode === "upload" ? (previewUrl ?? playlist.coverUrl) : url.trim()

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center px-3 py-4" role="dialog" aria-modal="true" aria-labelledby="playlist-cover-title">
      <div className="absolute inset-0 bg-black/40" onClick={() => { if (!busy && !compressing) onClose() }} aria-hidden="true" />
      <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
        <div className="flex items-start gap-3 border-b border-[var(--border)] px-5 py-5 sm:px-6">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)]/10 text-[var(--accent)]"><ImagePlus size={19} /></span>
          <div className="min-w-0 flex-1">
            <h2 id="playlist-cover-title" className="text-base font-bold text-[var(--foreground)]">Playlist thumbnail</h2>
            <p className="mt-1 truncate text-sm text-[var(--muted)]">{playlist.title} · {playlist.language}</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy || compressing} aria-label="Close thumbnail editor" className="rounded-lg p-2 text-[var(--muted)] hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-40 dark:hover:bg-white/5"><X size={18} /></button>
        </div>
        <fieldset disabled={busy || compressing} className="space-y-5 px-5 py-5 sm:px-6">
          <input ref={fileInput} id="playlist-cover-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { void chooseImage(event.target.files?.[0] ?? null); event.target.value = "" }} className="hidden" />
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Preview</span>
              {playlist.coverUrl && <button type="button" onClick={() => { setMode("url"); setUrl(""); setError("") }} className="text-xs font-medium text-red-500 hover:underline">Remove thumbnail</button>}
            </div>
            <div className="flex h-36 items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-black/[0.03] dark:bg-white/[0.03]">
              {preview ? (
                <LectureThumbnail src={preview} alt="Playlist thumbnail preview" className="h-full w-full object-contain" />
              ) : (
                <div className="flex flex-col items-center gap-2 text-[var(--muted)]"><ImageIcon size={28} strokeWidth={1.4} /><span className="text-xs">No custom thumbnail</span></div>
              )}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Choose image source</p>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/[0.04] p-1 dark:bg-white/[0.04]">
              <button type="button" aria-pressed={mode === "upload"} onClick={openImagePicker} className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${mode === "upload" ? "bg-[var(--surface)] text-[var(--accent)] shadow-sm" : "text-[var(--muted)] hover:text-[var(--foreground)]"}`}><UploadCloud size={16} /> Upload image</button>
              <button type="button" aria-pressed={mode === "url"} onClick={() => { setMode("url"); setError("") }} className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${mode === "url" ? "bg-[var(--surface)] text-[var(--accent)] shadow-sm" : "text-[var(--muted)] hover:text-[var(--foreground)]"}`}><Link2 size={16} /> Image URL</button>
            </div>
          </div>
          {mode === "upload" ? (
            <div
              onDragOver={(event) => {
                event.preventDefault()
                event.dataTransfer.dropEffect = busy || compressing ? "none" : "copy"
                if (!busy && !compressing) setDragging(true)
              }}
              onDragLeave={(event) => {
                if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
                setDragging(false)
              }}
              onDrop={(event) => {
                event.preventDefault()
                event.stopPropagation()
                setDragging(false)
                if (busy || compressing) return
                if (event.dataTransfer.files.length !== 1) {
                  setError("Drop one image at a time.")
                  return
                }
                void chooseImage(event.dataTransfer.files[0])
              }}
              className={`rounded-xl border border-dashed transition-colors ${dragging ? "border-[var(--accent)] bg-[var(--accent)]/10" : "border-[var(--accent)]/50"}`}
            >
              <button type="button" onClick={openImagePicker} aria-label="Choose playlist thumbnail image" className="flex w-full cursor-pointer flex-col items-center gap-1 rounded-xl px-4 py-4 text-center transition-colors hover:bg-[var(--accent)]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40">
                <UploadCloud size={21} className="mb-1 text-[var(--accent)]" />
                <span className="max-w-full truncate text-sm font-semibold text-[var(--foreground)]">{compressing ? "Optimizing image..." : dragging ? "Drop your image here" : image ? image.name : "Drag and drop an image, or click to choose"}</span>
                <span className="text-xs text-[var(--muted)]">{image ? `${Math.ceil(image.size / 1024)} KB · click to choose a different image` : "JPEG, PNG or WebP · up to 10 MB (large images auto-compressed)"}</span>
              </button>
            </div>
          ) : (
            <div>
              <label htmlFor="playlist-cover-url" className="mb-1.5 block text-sm font-medium text-[var(--foreground)]">Image URL or public path</label>
              <input id="playlist-cover-url" type="text" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/image.jpg" className="admin-input w-full px-3 py-2.5 text-sm" />
              <p className="mt-2 text-xs text-[var(--muted)]">Use an image URL or a path such as /playlists/cover.jpg. Leave empty to remove the custom thumbnail.</p>
            </div>
          )}
        </fieldset>
        {error && <p role="alert" className="px-5 pb-4 text-sm text-red-500 sm:px-6">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-[var(--border)] px-5 py-4 sm:px-6">
          <button type="button" disabled={busy || compressing} onClick={onClose} className="rounded-lg border border-[var(--border)] px-4 py-2.5 text-sm font-medium text-[var(--foreground)] hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-40 dark:hover:bg-white/5">Cancel</button>
          <button type="button" disabled={busy || compressing || (mode === "upload" && !image)} onClick={() => void save()} className="admin-gradient-accent rounded-lg px-4 py-2.5 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-40">{compressing ? "Optimizing..." : busy ? "Saving..." : "Save thumbnail"}</button>
        </div>
      </div>
    </div>
  )
}
