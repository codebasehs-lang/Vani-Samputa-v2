import { readdir, stat, unlink, writeFile, mkdir } from "node:fs/promises"
import path from "node:path"

export const ARTICLE_IMAGE_DIR = path.join(process.cwd(), "public", "images", "articles")
export const ARTICLE_IMAGE_EXTENSIONS = ["webp", "jpg", "jpeg", "png"] as const
export const MAX_ARTICLE_IMAGE_SIZE = 2 * 1024 * 1024

const FILE_PATTERN = /^([a-z0-9_-]+)\.(webp|jpe?g|png)$/i

export function validArticleImageId(id: string) {
  return /^[a-z0-9_-]{1,64}$/i.test(id)
}

type ArticleImageFile = { file: string; version: number }

/** Maps article id → newest image file in public/images/articles (files are named `<articleId>.<ext>`). */
export async function listArticleImages(): Promise<Map<string, ArticleImageFile>> {
  const images = new Map<string, ArticleImageFile>()
  let names: string[]
  try {
    names = await readdir(ARTICLE_IMAGE_DIR)
  } catch {
    return images
  }
  await Promise.all(
    names.map(async (name) => {
      const match = FILE_PATTERN.exec(name)
      if (!match) return
      try {
        const info = await stat(path.join(ARTICLE_IMAGE_DIR, name))
        if (!info.isFile()) return
        const version = Math.round(info.mtimeMs)
        const current = images.get(match[1])
        if (!current || version > current.version) images.set(match[1], { file: name, version })
      } catch {}
    }),
  )
  return images
}

export async function findArticleImage(id: string) {
  if (!validArticleImageId(id)) return null
  return (await listArticleImages()).get(id) ?? null
}

export function articleImageUrl(id: string, version: number) {
  return `/api/article-images/${id}?v=${version}`
}

/** An image in public/images/articles/<id>.* wins; otherwise fall back to the manual Cover URL. */
export function resolveArticleCover(article: { id: string; coverUrl: string | null }, images: Map<string, ArticleImageFile>) {
  const image = images.get(article.id)
  if (image) return articleImageUrl(article.id, image.version)
  return article.coverUrl?.trim() || null
}

export async function removeArticleImages(id: string) {
  if (!validArticleImageId(id)) return
  let names: string[]
  try {
    names = await readdir(ARTICLE_IMAGE_DIR)
  } catch {
    return
  }
  await Promise.all(
    names
      .filter((name) => FILE_PATTERN.exec(name)?.[1] === id)
      .map((name) => unlink(path.join(ARTICLE_IMAGE_DIR, name)).catch(() => undefined)),
  )
}

export async function saveArticleImage(id: string, bytes: Buffer, extension: string) {
  await mkdir(ARTICLE_IMAGE_DIR, { recursive: true })
  await removeArticleImages(id)
  await writeFile(path.join(ARTICLE_IMAGE_DIR, `${id}.${extension}`), bytes)
  return findArticleImage(id)
}
