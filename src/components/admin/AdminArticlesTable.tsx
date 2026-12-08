"use client"

import { ConfirmDialog } from "@/components/admin/ConfirmDialog"
import { ADMIN_COLORS, adminGradient } from "@/lib/adminColors"
import { articleSlug } from "@/lib/articleImport"
import { ExternalLink, FileText, ImagePlus, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

export type AdminArticleRow = {
  id: string
  title: string
  slug: string
  excerpt: string | null
  coverUrl: string | null
  imageUrl: string | null
  publishedAt: string | null
  updatedAt: string
}

const IMAGE_TARGET_SIZE = 1.5 * 1024 * 1024
const IMAGE_MAX_WIDTH = 1920

// AI-generated PNGs are often several MB; re-encode them as WebP in the browser before upload.
async function optimizeArticleImage(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file)
  try {
    if (file.size <= IMAGE_TARGET_SIZE && bitmap.width <= IMAGE_MAX_WIDTH) return file
    let scale = Math.min(1, IMAGE_MAX_WIDTH / bitmap.width)
    for (const quality of [0.86, 0.8, 0.72, 0.64]) {
      const canvas = document.createElement("canvas")
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      const context = canvas.getContext("2d")
      if (!context) break
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality))
      if (!blob || blob.type !== "image/webp") break
      if (blob.size <= IMAGE_TARGET_SIZE) return new File([blob], "cover.webp", { type: "image/webp" })
      scale *= 0.85
    }
    throw new Error("Could not reduce this image below 1.5 MB. Try a smaller image.")
  } finally {
    bitmap.close()
  }
}

function isFolderImage(url: string | null) {
  return Boolean(url?.startsWith("/api/article-images/"))
}

type ArticleForm = { title: string; slug: string; excerpt: string; coverUrl: string; body: string }

const EMPTY_FORM: ArticleForm = { title: "", slug: "", excerpt: "", coverUrl: "", body: "" }

function formatDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"
}

export function AdminArticlesTable({ articles }: { articles: AdminArticleRow[] }) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  // null = closed, "new" = add, otherwise the article being edited
  const [editing, setEditing] = useState<AdminArticleRow | "new" | null>(null)
  const [form, setForm] = useState<ArticleForm>(EMPTY_FORM)
  const [slugTouched, setSlugTouched] = useState(false)
  const [loadingBody, setLoadingBody] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<AdminArticleRow | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [images, setImages] = useState<Record<string, string | null>>({})
  const [uploadingId, setUploadingId] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const uploadTarget = useRef<AdminArticleRow | null>(null)

  const imageOf = (a: AdminArticleRow) => (a.id in images ? images[a.id] : a.imageUrl)

  function chooseImage(article: AdminArticleRow) {
    uploadTarget.current = article
    fileInput.current?.click()
  }

  async function uploadImage(file: File | undefined) {
    const article = uploadTarget.current
    if (!file || !article) return
    setUploadingId(article.id)
    try {
      const body = new FormData()
      body.set("id", article.id)
      body.set("image", await optimizeArticleImage(file))
      const res = await fetch("/api/admin/articles/image", { method: "POST", body })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error ?? "Upload failed.")
      setImages((m) => ({ ...m, [article.id]: data.imageUrl }))
      toast.success(`Image saved for “${article.title}”.`)
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed.")
    } finally {
      setUploadingId(null)
    }
  }

  async function removeImage(article: AdminArticleRow) {
    setUploadingId(article.id)
    try {
      const res = await fetch(`/api/admin/articles/image?id=${encodeURIComponent(article.id)}`, { method: "DELETE" })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error ?? "Could not remove the image.")
      setImages((m) => ({ ...m, [article.id]: data.imageUrl }))
      toast.success("Image removed.")
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove the image.")
    } finally {
      setUploadingId(null)
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return articles
    return articles.filter((a) => [a.title, a.slug, a.excerpt ?? ""].some((v) => v.toLowerCase().includes(q)))
  }, [articles, query])

  useEffect(() => {
    if (!editing) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving) setEditing(null)
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [editing, saving])

  function openAdd() {
    setForm(EMPTY_FORM)
    setSlugTouched(false)
    setError("")
    setEditing("new")
  }

  async function openEdit(article: AdminArticleRow) {
    setForm({ title: article.title, slug: article.slug, excerpt: article.excerpt ?? "", coverUrl: article.coverUrl ?? "", body: "" })
    setSlugTouched(true)
    setError("")
    setEditing(article)
    setLoadingBody(true)
    try {
      const res = await fetch(`/api/admin/articles?id=${encodeURIComponent(article.id)}`)
      if (!res.ok) throw new Error()
      const data = await res.json() as { body: string }
      setForm((f) => ({ ...f, body: data.body }))
    } catch {
      toast.error("Could not load the article body.")
      setEditing(null)
    } finally {
      setLoadingBody(false)
    }
  }

  function setField(key: keyof ArticleForm, value: string) {
    setForm((f) => {
      const next = { ...f, [key]: value }
      if (key === "title" && !slugTouched) next.slug = articleSlug(value)
      return next
    })
    if (key === "slug") setSlugTouched(true)
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!editing) return
    setSaving(true)
    setError("")
    try {
      const isNew = editing === "new"
      const res = await fetch("/api/admin/articles", {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isNew ? form : { id: editing.id, ...form }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(data?.error ?? "Failed to save.")
        return
      }
      toast.success(isNew ? "Article created." : "Article updated.")
      setEditing(null)
      router.refresh()
    } catch {
      setError("Could not save. Check your connection and try again.")
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/admin/articles?id=${encodeURIComponent(deleteTarget.id)}`, { method: "DELETE" })
      if (!res.ok) throw new Error()
      toast.success("Article deleted.")
      setDeleteTarget(null)
      router.refresh()
    } catch {
      toast.error("Failed to delete article.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => { void uploadImage(e.target.files?.[0]); e.target.value = "" }}
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Search articles</span>
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, slug or excerpt…"
            className="admin-input w-full py-2 pl-9 pr-3 text-sm"
          />
        </label>
        <button
          type="button"
          onClick={openAdd}
          style={{ background: adminGradient(ADMIN_COLORS.articles) }}
          className="flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <Plus size={16} />Add article
        </button>
      </div>

      {articles.length === 0 ? (
        <div className="admin-panel flex flex-col items-center gap-3 px-4 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full text-white" style={{ background: adminGradient(ADMIN_COLORS.articles) }}>
            <FileText size={22} strokeWidth={1.5} />
          </span>
          <p className="text-sm font-medium text-[var(--foreground)]">No articles yet</p>
          <p className="text-xs text-[var(--muted)]">Add an article or import them from Excel.</p>
        </div>
      ) : (
        <div role="region" aria-label="Articles table" tabIndex={0} className="admin-panel max-w-full overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-[var(--surface)]">
              <tr>
                <th className="w-10 px-3 py-2.5 text-left text-xs font-semibold text-[var(--muted)]">#</th>
                <th className="px-3 py-2.5 text-left text-xs font-semibold text-[var(--muted)]">Image</th>
                <th className="px-3 py-2.5 text-left text-xs font-semibold text-[var(--muted)]">Title</th>
                <th className="px-3 py-2.5 text-left text-xs font-semibold text-[var(--muted)]">Excerpt</th>
                <th className="px-3 py-2.5 text-left text-xs font-semibold text-[var(--muted)]">Published</th>
                <th className="px-3 py-2.5 text-left text-xs font-semibold text-[var(--muted)]">Updated</th>
                <th className="px-3 py-2.5 text-right text-xs font-semibold text-[var(--muted)]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr className="border-t border-[var(--border)]">
                  <td colSpan={7} className="px-3 py-6 text-center text-sm text-[var(--muted)]">No articles match “{query}”.</td>
                </tr>
              )}
              {filtered.map((a, i) => (
                <tr key={a.id} className="border-t border-[var(--border)] transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.03]">
                  <td className="px-3 py-2.5 text-xs text-[var(--muted)]">{i + 1}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => chooseImage(a)}
                        disabled={uploadingId !== null}
                        aria-label={`${imageOf(a) ? "Replace" : "Upload"} image for ${a.title}`}
                        title={imageOf(a) ? "Replace image" : "Upload image"}
                        className="relative flex h-9 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-dashed border-[var(--border)] text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-wait"
                      >
                        {uploadingId === a.id ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : imageOf(a) ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={imageOf(a)!} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <ImagePlus size={15} strokeWidth={1.75} />
                        )}
                      </button>
                      {isFolderImage(imageOf(a)) && uploadingId !== a.id && (
                        <button
                          type="button"
                          onClick={() => void removeImage(a)}
                          disabled={uploadingId !== null}
                          aria-label={`Remove image for ${a.title}`}
                          title="Remove image"
                          className="rounded p-1 text-[var(--muted)] hover:text-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="max-w-[320px] px-3 py-2.5">
                    <p className="truncate font-medium text-[var(--foreground)]" title={a.title}>{a.title}</p>
                    <p className="truncate text-[10px] text-[var(--muted)]">/{a.slug}</p>
                  </td>
                  <td className="max-w-[320px] truncate px-3 py-2.5 text-xs text-[var(--muted)]" title={a.excerpt ?? ""}>{a.excerpt || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-[var(--foreground)]">{formatDate(a.publishedAt)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-[var(--foreground)]">{formatDate(a.updatedAt)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/articles/${a.slug}`}
                        target="_blank"
                        aria-label={`View ${a.title} on site`}
                        title="View on site"
                        className="rounded-lg p-1.5 text-[var(--muted)] transition-colors hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <ExternalLink size={15} strokeWidth={1.75} />
                      </Link>
                      <button
                        type="button"
                        onClick={() => openEdit(a)}
                        aria-label={`Edit ${a.title}`}
                        title="Edit article"
                        className="rounded-lg p-1.5 text-[var(--muted)] transition-colors hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <Pencil size={15} strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(a)}
                        aria-label={`Delete ${a.title}`}
                        title="Delete article"
                        className="rounded-lg p-1.5 text-[var(--muted)] transition-colors hover:text-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                      >
                        <Trash2 size={15} strokeWidth={1.75} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-3 py-4 sm:px-4" role="dialog" aria-modal="true" aria-labelledby="article-modal-title">
          <div className="absolute inset-0 bg-black/40" onClick={() => !saving && setEditing(null)} aria-hidden="true" />
          <form
            onSubmit={save}
            className="relative max-h-[calc(100dvh-2rem)] w-full min-w-0 max-w-2xl overflow-y-auto overscroll-contain rounded-lg border border-[var(--border)] p-4 shadow-xl sm:p-5"
            style={{ background: "var(--surface)" }}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="article-modal-title" className="text-base font-semibold text-[var(--foreground)]">
                {editing === "new" ? "Add article" : "Edit article"}
              </h2>
              <button type="button" onClick={() => setEditing(null)} disabled={saving} aria-label="Close" className="rounded-lg p-1 text-[var(--muted)] hover:text-[var(--foreground)]">
                <X size={16} />
              </button>
            </div>
            <div className="flex flex-col gap-3">
              <label className="text-xs font-medium text-[var(--muted)]">
                Title
                <input autoFocus required value={form.title} onChange={(e) => setField("title", e.target.value)} className="admin-input mt-1 block w-full px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-medium text-[var(--muted)]">
                Slug
                <input required value={form.slug} onChange={(e) => setField("slug", e.target.value)} className="admin-input mt-1 block w-full px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-medium text-[var(--muted)]">
                Excerpt
                <input value={form.excerpt} onChange={(e) => setField("excerpt", e.target.value)} className="admin-input mt-1 block w-full px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-medium text-[var(--muted)]">
                Cover URL
                <input type="url" value={form.coverUrl} onChange={(e) => setField("coverUrl", e.target.value)} className="admin-input mt-1 block w-full px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-medium text-[var(--muted)]">
                Body (Markdown)
                <textarea
                  required
                  rows={12}
                  value={form.body}
                  disabled={loadingBody}
                  placeholder={loadingBody ? "Loading…" : ""}
                  onChange={(e) => setField("body", e.target.value)}
                  className="admin-textarea mt-1 block w-full px-3 py-2 font-mono text-sm"
                />
              </label>
            </div>
            {error && <p className="mt-3 text-xs text-red-500">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} disabled={saving} className="rounded-full px-4 py-2 text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || loadingBody}
                style={{ background: adminGradient(ADMIN_COLORS.articles) }}
                className="rounded-full px-5 py-2 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:opacity-60"
              >
                {saving ? "Saving…" : editing === "new" ? "Publish article" : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this article?"
        description={deleteTarget ? `“${deleteTarget.title}” will be permanently deleted.` : undefined}
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}
