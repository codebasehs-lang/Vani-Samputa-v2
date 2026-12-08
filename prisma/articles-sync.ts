/**
 * Copies articles between databases while keeping their IDs, so images named
 * public/images/articles/<articleId>.* keep working on every server.
 *
 *   npm run articles:export   -> writes prisma/data/articles.json from the current DATABASE_URL
 *   npm run articles:import   -> creates/updates those articles (same IDs) in the current DATABASE_URL
 */
import "dotenv/config"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { PrismaMariaDb } from "@prisma/adapter-mariadb"
import { PrismaClient } from "../src/generated/prisma/client"

const DATA_FILE = path.join(process.cwd(), "prisma", "data", "articles.json")

type ArticleRecord = {
  id: string
  title: string
  slug: string
  body: string
  excerpt: string | null
  coverUrl: string | null
  publishedAt: string | null
  createdAt: string
}

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(process.env.DATABASE_URL!) })

async function exportArticles() {
  const articles = await prisma.article.findMany({
    where: { NOT: { slug: { startsWith: "about-" } } },
    orderBy: { createdAt: "asc" },
  })
  const records: ArticleRecord[] = articles.map((a) => ({
    id: a.id,
    title: a.title,
    slug: a.slug,
    body: a.body,
    excerpt: a.excerpt,
    coverUrl: a.coverUrl,
    publishedAt: a.publishedAt?.toISOString() ?? null,
    createdAt: a.createdAt.toISOString(),
  }))
  if (records.length === 0) {
    // Running export on an empty server would wipe the shared file; refuse instead.
    console.error("No articles in this database, so nothing was exported and the file was left unchanged.")
    console.error("On a server, restore the file with `git checkout HEAD -- prisma/data/articles.json` and run `npm run articles:import`.")
    process.exitCode = 1
    return
  }
  await mkdir(path.dirname(DATA_FILE), { recursive: true })
  await writeFile(DATA_FILE, JSON.stringify(records, null, 2) + "\n", "utf8")
  console.log(`Exported ${records.length} articles to ${path.relative(process.cwd(), DATA_FILE)}`)
}

async function importArticles() {
  const records = JSON.parse(await readFile(DATA_FILE, "utf8")) as ArticleRecord[]
  if (records.length === 0) {
    console.error(`${path.relative(process.cwd(), DATA_FILE)} has no articles. Restore it with \`git checkout HEAD -- prisma/data/articles.json\`, then import again.`)
    process.exitCode = 1
    return
  }
  const result = { created: 0, updated: 0, reassigned: 0, failed: 0 }

  for (const r of records) {
    const data = {
      title: r.title,
      slug: r.slug,
      body: r.body,
      excerpt: r.excerpt,
      coverUrl: r.coverUrl,
      publishedAt: r.publishedAt ? new Date(r.publishedAt) : null,
    }
    try {
      const [byId, bySlug] = await Promise.all([
        prisma.article.findUnique({ where: { id: r.id }, select: { id: true } }),
        prisma.article.findUnique({ where: { slug: r.slug }, select: { id: true } }),
      ])
      if (bySlug && bySlug.id !== r.id) {
        if (byId) throw new Error(`slug "${r.slug}" belongs to another article (${bySlug.id})`)
        // Same article imported earlier with a different ID: switch it to the shared ID.
        await prisma.article.update({ where: { id: bySlug.id }, data: { ...data, id: r.id } })
        result.reassigned++
      } else if (byId) {
        await prisma.article.update({ where: { id: r.id }, data })
        result.updated++
      } else {
        await prisma.article.create({ data: { ...data, id: r.id, createdAt: new Date(r.createdAt) } })
        result.created++
      }
    } catch (error) {
      result.failed++
      console.error(`  ✗ ${r.slug}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const ids = new Set(records.map((r) => r.id))
  const extra = await prisma.article.findMany({
    where: { NOT: [{ slug: { startsWith: "about-" } }, { id: { in: [...ids] } }] },
    select: { slug: true },
  })
  console.log(`Created ${result.created}, updated ${result.updated}, ID changed ${result.reassigned}, failed ${result.failed}`)
  if (extra.length) console.log(`Note: ${extra.length} article(s) on this server are not in the file and were left unchanged: ${extra.map((a) => a.slug).join(", ")}`)
  if (result.failed) process.exitCode = 1
}

const mode = process.argv[2]
const run = mode === "export" ? exportArticles : mode === "import" ? importArticles : null
if (!run) {
  console.error("Usage: tsx prisma/articles-sync.ts <export|import>")
  process.exit(1)
}
run()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
