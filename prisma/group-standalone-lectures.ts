/**
 * Moves every lecture without a playlist into a "One Day Lectures" playlist
 * for its language + media type (e.g. Odia Audio → "One Day Lectures").
 *
 * Dry run:  npx tsx prisma/group-standalone-lectures.ts
 * Apply:    npx tsx prisma/group-standalone-lectures.ts --apply
 *
 * Safe to re-run: existing "One Day Lectures" playlists are reused and new
 * lectures are appended after the ones already in them.
 */
import "dotenv/config"
import { PrismaMariaDb } from "@prisma/adapter-mariadb"
import { PrismaClient, type MediaType } from "../src/generated/prisma/client"

const PLAYLIST_TITLE = "One Day Lectures"
const apply = process.argv.includes("--apply")

const prisma = new PrismaClient({
  adapter: new PrismaMariaDb(process.env.DATABASE_URL!),
})

async function main() {
  const standalone = await prisma.lecture.findMany({
    where: { playlistId: null },
    select: { id: true, language: true, mediaType: true },
    // Newest talks first inside each playlist.
    orderBy: [{ lectureDate: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
  })

  const groups = new Map<string, { language: string; mediaType: MediaType; ids: string[] }>()
  for (const lecture of standalone) {
    const key = `${lecture.language}|${lecture.mediaType}`
    const group = groups.get(key) ?? { language: lecture.language, mediaType: lecture.mediaType, ids: [] }
    group.ids.push(lecture.id)
    groups.set(key, group)
  }

  console.log(`${apply ? "Applying" : "Dry run"}: ${standalone.length} standalone lecture(s) in ${groups.size} group(s)`)

  for (const { language, mediaType, ids } of groups.values()) {
    const existing = await prisma.playlist.findFirst({
      where: { title: PLAYLIST_TITLE, language, mediaType },
      select: { id: true, _count: { select: { lectures: true } } },
    })
    console.log(`  ${language} ${mediaType}: ${ids.length} lecture(s) → ${existing ? "existing" : "new"} "${PLAYLIST_TITLE}"`)
    if (!apply) continue

    const playlistId = existing?.id ?? (await prisma.playlist.create({
      data: {
        title: PLAYLIST_TITLE,
        description: `Single talks by HH Haladhara Svāmī Mahārāja in ${language}.`,
        language,
        category: PLAYLIST_TITLE,
        mediaType,
      },
      select: { id: true },
    })).id

    const offset = existing?._count.lectures ?? 0
    await prisma.$transaction(ids.map((id, index) =>
      prisma.lecture.update({ where: { id }, data: { playlistId, sortOrder: offset + index } })
    ))
  }

  if (!apply) console.log("No changes made. Re-run with --apply to move the lectures.")
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
