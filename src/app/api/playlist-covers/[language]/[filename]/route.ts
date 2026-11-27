import { readFile } from "node:fs/promises"
import path from "node:path"
import { NextResponse } from "next/server"

export async function GET(_request: Request, { params }: RouteContext<"/api/playlist-covers/[language]/[filename]">) {
  const { language, filename } = await params
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(language) || !/^[a-z0-9-]+\.(jpg|png|webp)$/.test(filename)) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 })
  }
  const extension = path.extname(filename)
  try {
    const image = await readFile(path.join(process.cwd(), "public", "playlists", language, filename))
    return new Response(image, {
      headers: {
        "Content-Type": extension === ".jpg" ? "image/jpeg" : `image/${extension.slice(1)}`,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json({ error: "Image not found." }, { status: 404 })
    }
    console.error("Could not read playlist cover:", error)
    return NextResponse.json({ error: "Could not read playlist image." }, { status: 500 })
  }
}
