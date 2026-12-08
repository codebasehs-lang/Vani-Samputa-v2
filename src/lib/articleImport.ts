import { isAboutSlug } from "./aboutContent"

export const MAX_ARTICLE_IMPORT_ROWS = 1000

export const ARTICLE_IMPORT_TEMPLATE_ROWS = [
  {
    Title: "Example article title",
    Slug: "example-article-title",
    Excerpt: "Short summary shown in article listings.",
    "Cover URL": "https://example.com/cover.jpg",
    "Published Date": "2025-06-04",
    Body: "# Heading\n\nArticle body in **Markdown**.",
  },
]

export type ArticleImportRow = Record<string, unknown>

export type ArticleImportInput = {
  title: string
  slug: string
  body: string
  excerpt: string | null
  coverUrl: string | null
  publishedAt?: Date
}

export function articleSlug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['\u2019]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
}

// Accepts YYYY-MM-DD or DD/MM/YYYY (also with "-" or "."); stored at 12:00 UTC so the calendar day is stable across time zones.
export function parsePublishedDate(value: string): Date | null {
  const iso = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  const dmy = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  const [y, m, d] = iso ? [iso[1], iso[2], iso[3]] : dmy ? [dmy[3], dmy[2], dmy[1]] : []
  if (!y) return null
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), 12))
  return date.getUTCMonth() === Number(m) - 1 && date.getUTCDate() === Number(d) ? date : null
}

function column(row: ArticleImportRow, ...names: string[]) {
  const normalized = names.map((name) => name.toLowerCase().replace(/[\s_-]/g, ""))
  const key = Object.keys(row).find((k) => normalized.includes(k.toLowerCase().replace(/[\s_-]/g, "")))
  const value = key ? row[key] : undefined
  return value === undefined || value === null ? "" : String(value).trim()
}

export function parseArticleRow(row: ArticleImportRow): { article: ArticleImportInput } | { error: string } {
  if (!row || typeof row !== "object" || Array.isArray(row)) return { error: "invalid row" }

  const title = column(row, "title")
  const body = column(row, "body", "content", "markdown")
  if (!title) return { error: "missing Title" }
  if (!body) return { error: "missing Body" }

  const slug = articleSlug(column(row, "slug") || title)
  if (!slug) return { error: "Slug could not be generated; add a Slug with letters or numbers" }
  if (isAboutSlug(slug)) return { error: `slug "${slug}" is reserved for About content` }

  const coverUrl = column(row, "coverurl", "cover", "image", "imageurl") || null
  if (coverUrl && !/^https?:\/\//i.test(coverUrl)) return { error: "Cover URL must start with http:// or https://" }

  const article: ArticleImportInput = { title, slug, body, excerpt: column(row, "excerpt", "summary") || null, coverUrl }
  const published = column(row, "publisheddate", "published", "publishedat", "date")
  if (published) {
    const publishedAt = parsePublishedDate(published)
    if (!publishedAt) return { error: `invalid Published Date "${published}"; use YYYY-MM-DD` }
    article.publishedAt = publishedAt
  }
  return { article }
}
