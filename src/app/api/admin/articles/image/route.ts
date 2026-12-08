import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/adminAuth"
import { articleImageUrl, MAX_ARTICLE_IMAGE_SIZE, removeArticleImages, saveArticleImage } from "@/lib/articleImages"
import { playlistCoverImageType } from "@/lib/playlistCovers"
import { prisma } from "@/lib/prisma"

async function findArticle(id: unknown) {
  if (typeof id !== "string" || !id.trim()) return null
  return prisma.article.findUnique({ where: { id }, select: { id: true, coverUrl: true } })
}

export async function POST(request: Request) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response

  const form = await request.formData()
  const image = form.get("image")
  const article = await findArticle(form.get("id"))
  if (!article) return NextResponse.json({ error: "Article not found." }, { status: 404 })
  if (!(image instanceof File) || !image.size) return NextResponse.json({ error: "Choose an image." }, { status: 400 })
  if (image.size > MAX_ARTICLE_IMAGE_SIZE) {
    return NextResponse.json({ error: "The image must be no larger than 2 MB." }, { status: 400 })
  }
  const bytes = Buffer.from(await image.arrayBuffer())
  const extension = playlistCoverImageType(bytes)
  if (!extension) return NextResponse.json({ error: "Choose a JPEG, PNG, or WebP image." }, { status: 400 })

  try {
    const saved = await saveArticleImage(article.id, bytes, extension)
    if (!saved) throw new Error("Image was not written")
    return NextResponse.json({ imageUrl: articleImageUrl(article.id, saved.version) })
  } catch (error) {
    console.error("Could not save article image:", error)
    return NextResponse.json({ error: "Could not save the image. The server needs a writable, persistent public folder." }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const guard = await requireAdmin()
  if (guard.response) return guard.response

  const article = await findArticle(new URL(request.url).searchParams.get("id"))
  if (!article) return NextResponse.json({ error: "Article not found." }, { status: 404 })
  await removeArticleImages(article.id)
  return NextResponse.json({ imageUrl: article.coverUrl?.trim() || null })
}
