import { NextRequest, NextResponse } from "next/server"
import { requireAdmin } from "@/lib/adminAuth"
import { prisma } from "@/lib/prisma"
import { isAboutSlug } from "@/lib/aboutContent"
import { parseArticleRow } from "@/lib/articleImport"
import { removeArticleImages } from "@/lib/articleImages"

export async function GET(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const id = req.nextUrl.searchParams.get("id")
  if (id) {
    const article = await prisma.article.findUnique({ where: { id } })
    if (!article || isAboutSlug(article.slug)) return NextResponse.json({ error: "Article not found." }, { status: 404 })
    return NextResponse.json(article)
  }
  const articles = await prisma.article.findMany({
    where: { NOT: { slug: { startsWith: "about-" } } },
    orderBy: { createdAt: "desc" },
  })
  return NextResponse.json(articles)
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response

  const { title, slug, body, excerpt, coverUrl } = await req.json().catch(() => ({}))
  if (typeof slug === "string" && isAboutSlug(slug)) {
    return NextResponse.json({ error: "This slug is reserved for About content." }, { status: 400 })
  }
  const parsed = parseArticleRow({ title, slug, body, excerpt, coverUrl })
  if ("error" in parsed) return NextResponse.json({ error: `Invalid article: ${parsed.error}` }, { status: 400 })

  const existing = await prisma.article.findUnique({ where: { slug: parsed.article.slug } })
  if (existing) return NextResponse.json({ error: "Slug already exists." }, { status: 409 })

  const article = await prisma.article.create({
    data: { ...parsed.article, publishedAt: parsed.article.publishedAt ?? new Date() },
  })
  return NextResponse.json(article)
}

export async function PATCH(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response

  const { id, title, slug, body, excerpt, coverUrl } = await req.json().catch(() => ({}))
  if (typeof id !== "string" || !id) return NextResponse.json({ error: "Missing id" }, { status: 400 })

  const current = await prisma.article.findUnique({ where: { id }, select: { slug: true } })
  if (!current || isAboutSlug(current.slug)) return NextResponse.json({ error: "Article not found." }, { status: 404 })

  const parsed = parseArticleRow({ title, slug, body, excerpt, coverUrl })
  if ("error" in parsed) return NextResponse.json({ error: `Invalid article: ${parsed.error}` }, { status: 400 })

  const clash = await prisma.article.findUnique({ where: { slug: parsed.article.slug }, select: { id: true } })
  if (clash && clash.id !== id) return NextResponse.json({ error: "Slug already exists." }, { status: 409 })

  const article = await prisma.article.update({ where: { id }, data: parsed.article })
  return NextResponse.json(article)
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response
  const id = req.nextUrl.searchParams.get("id")
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 })
  await prisma.article.delete({ where: { id } })
  await removeArticleImages(id)
  return NextResponse.json({ ok: true })
}
