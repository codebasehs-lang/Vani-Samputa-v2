"use client"

import { Breadcrumbs } from "@/components/admin/Breadcrumbs"
import { ADMIN_COLORS, adminGradient } from "@/lib/adminColors"
import { ARTICLE_IMPORT_TEMPLATE_ROWS, MAX_ARTICLE_IMPORT_ROWS } from "@/lib/articleImport"
import { CircleAlert, CircleCheck, Download, List, Upload } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { toast } from "sonner"
import * as XLSX from "xlsx"

type Row = Record<string, string>

type ImportResult = {
  created: number
  updated: number
  skipped: number
  errorCount: number
  errors: string[]
}

export default function ImportArticlesPage() {
  const router = useRouter()
  const [rows, setRows] = useState<Row[]>([])
  const [fileName, setFileName] = useState("")
  const [result, setResult] = useState<ImportResult | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  function downloadTemplate() {
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(ARTICLE_IMPORT_TEMPLATE_ROWS), "Articles")
    XLSX.writeFile(workbook, "articles-import-template.xlsx")
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    setResult(null)
    setRows([])
    setFileName("")
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { cellDates: true })
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      // Real Excel date cells become YYYY-MM-DD so the server never has to guess a locale format.
      const cellText = (value: unknown) => value instanceof Date
        ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`
        : String(value)
      const parsed = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: true })
        .map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key.trim(), cellText(value)])))
        .filter((row) => Object.values(row).some((value) => value.trim()))
      if (!parsed.length) {
        toast.error("The spreadsheet has no article rows.")
        return
      }
      if (parsed.length > MAX_ARTICLE_IMPORT_ROWS) {
        toast.error(`An article file can contain at most ${MAX_ARTICLE_IMPORT_ROWS} rows.`)
        return
      }
      setRows(parsed)
      setFileName(file.name)
    } catch {
      toast.error("Could not read the spreadsheet. Upload a valid .xlsx, .xls or .csv file.")
    }
  }

  async function importArticles() {
    if (!rows.length) return
    setBusy(true)
    setResult(null)
    try {
      const res = await fetch("/api/admin/articles/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        toast.error(data?.error ?? "Failed to import articles.")
        return
      }
      setResult(data as ImportResult)
      if (data.errorCount) toast.error(`Import finished with ${data.errorCount} errors. Review the results below.`)
      else toast.success(`Imported: ${data.created} created, ${data.updated} updated.`)
      router.refresh()
    } catch {
      toast.error("Could not complete the import. Check your connection and try again.")
    } finally {
      setBusy(false)
    }
  }

  const headers = rows.length > 0 ? Object.keys(rows[0]) : []

  return (
    <div className="max-w-4xl">
      <Breadcrumbs items={[{ label: "Articles", href: "/admin/articles" }, { label: "Import Excel" }]} />
      <h1 className="mb-2 text-2xl font-bold text-[var(--foreground)]">Import Articles</h1>
      <p className="mb-6 text-sm text-[var(--muted)]">
        Bulk create or update articles from a spreadsheet. Rows are matched by <code>Slug</code>: an existing slug is updated,
        a new slug creates a published article. If <code>Slug</code> is empty it is generated from the title.
      </p>

      <div className="admin-panel mb-5 p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">1) Download template</p>
        <p className="mb-3 text-sm text-[var(--muted)]">
          Columns: <code>Title</code> (required), <code>Body</code> (required, Markdown), <code>Slug</code>, <code>Excerpt</code>, <code>Cover URL</code>,
          <code> Published Date</code> (YYYY-MM-DD; defaults to today for new articles).
        </p>
        <button
          onClick={downloadTemplate}
          style={{ background: adminGradient(ADMIN_COLORS.articles) }}
          className="flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <Download size={14} strokeWidth={1.75} /> Download XLS Template
        </button>
      </div>

      <div className="admin-panel mb-4 border-dashed p-6 text-center">
        <p className="mb-2 text-sm text-[var(--muted)]">
          2) Upload the filled file (.xlsx, .xls or .csv). The first sheet is used; up to {MAX_ARTICLE_IMPORT_ROWS} rows.
        </p>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} className="hidden" />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          style={{ background: adminGradient(ADMIN_COLORS.articles) }}
          className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-60"
        >
          <Upload size={14} strokeWidth={1.75} /> Choose File
        </button>
        {fileName && <p className="mt-2 text-xs text-[var(--muted)]">{fileName}</p>}
      </div>

      {rows.length > 0 && (
        <div className="mb-5">
          <p className="mb-2 text-sm text-[var(--muted)]">{rows.length} rows loaded (showing first 6)</p>
          <div role="region" aria-label="Article spreadsheet preview" tabIndex={0} className="admin-panel max-w-full overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead className="bg-[var(--surface)]">
                <tr>
                  {headers.map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-semibold text-[var(--muted)]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 6).map((row, i) => (
                  <tr key={i} className="border-t border-[var(--border)]">
                    {headers.map((h) => (
                      <td key={h} className="max-w-[260px] truncate px-3 py-2 text-[var(--foreground)]">{row[h]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            onClick={importArticles}
            disabled={busy}
            style={{ background: adminGradient(ADMIN_COLORS.articles) }}
            className="mt-4 rounded-full px-6 py-2.5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-60"
          >
            {busy ? "Importing…" : `Import ${rows.length} Articles`}
          </button>
        </div>
      )}

      {result && (
        <div className="admin-panel admin-gradient-surface p-4">
          <p className="text-sm font-semibold text-[var(--foreground)]">Import complete</p>
          <p className="flex items-center gap-1.5 text-sm text-green-600">
            <CircleCheck size={13} strokeWidth={1.75} /> Created: {result.created}
          </p>
          <p className="flex items-center gap-1.5 text-sm text-blue-600">
            <CircleCheck size={13} strokeWidth={1.75} /> Updated: {result.updated}
          </p>
          <p className="text-sm text-[var(--muted)]">Skipped: {result.skipped}</p>
          <Link
            href="/admin/articles"
            style={{ background: adminGradient(ADMIN_COLORS.articles) }}
            className="mt-3 inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <List size={14} strokeWidth={1.75} /> View all articles
          </Link>
          {result.errors.length > 0 && (
            <div className="mt-2">
              <p className="flex items-center gap-1.5 text-xs text-red-500">
                <CircleAlert size={13} strokeWidth={1.75} /> Errors: {result.errorCount}
                {result.errorCount > result.errors.length && ` (showing first ${result.errors.length})`}
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-red-500">
                {result.errors.map((message, i) => (
                  <li key={i}>{message}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
