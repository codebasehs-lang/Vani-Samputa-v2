import { readFile } from "node:fs/promises"
import path from "node:path"
import { NextResponse } from "next/server"
import { ARTICLE_IMAGE_DIR, findArticleImage } from "@/lib/articleImages"

const CONTENT_TYPES: Record<string, string> = { ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png" }

export async function GET(request: Request, { params }: RouteContext<"/api/article-images/[id]">) {
  const { id } = await params
  const image = await findArticleImage(id)
  if (!image) return NextResponse.json({ error: "Image not found." }, { status: 404 })
  try {
    const bytes = await readFile(path.join(ARTICLE_IMAGE_DIR, image.file))
    const versioned = new URL(request.url).searchParams.get("v") === String(image.version)
    return new Response(bytes, {
      headers: {
        "Content-Type": CONTENT_TYPES[path.extname(image.file).toLowerCase()] ?? "application/octet-stream",
        "Cache-Control": versioned ? "public, max-age=31536000, immutable" : "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json({ error: "Image not found." }, { status: 404 })
    }
    console.error("Could not read article image:", error)
    return NextResponse.json({ error: "Could not read article image." }, { status: 500 })
  }
}
