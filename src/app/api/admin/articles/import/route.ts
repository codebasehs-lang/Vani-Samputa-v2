import { NextRequest, NextResponse } from "next/server"
import { requireAdmin } from "@/lib/adminAuth"
import { prisma } from "@/lib/prisma"
import { MAX_ARTICLE_IMPORT_ROWS, parseArticleRow, type ArticleImportRow } from "@/lib/articleImport"

export async function POST(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response

  const { rows } = await req.json().catch(() => ({})) as { rows?: ArticleImportRow[] }
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > MAX_ARTICLE_IMPORT_ROWS) {
    return NextResponse.json({ error: `Provide 1 to ${MAX_ARTICLE_IMPORT_ROWS} article rows.` }, { status: 400 })
  }

  const result = { created: 0, updated: 0, skipped: 0, errors: [] as string[] }
  const seen = new Set<string>()

  for (const [index, row] of rows.entries()) {
    const label = `Row ${index + 2}`
    const parsed = parseArticleRow(row)
    if ("error" in parsed) {
      result.skipped++
      result.errors.push(`${label}: ${parsed.error}`)
      continue
    }
    const { article } = parsed
    if (seen.has(article.slug)) {
      result.skipped++
      result.errors.push(`${label}: duplicate slug "${article.slug}" in file`)
      continue
    }
    seen.add(article.slug)

    try {
      const existing = await prisma.article.findUnique({ where: { slug: article.slug }, select: { id: true } })
      if (existing) {
        await prisma.article.update({ where: { id: existing.id }, data: article })
        result.updated++
      } else {
        await prisma.article.create({ data: { ...article, publishedAt: article.publishedAt ?? new Date() } })
        result.created++
      }
    } catch (error) {
      result.skipped++
      result.errors.push(`${label}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  return NextResponse.json({ ...result, errorCount: result.errors.length, errors: result.errors.slice(0, 25) })
}
