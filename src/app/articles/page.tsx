import Link from "next/link"
import type { Metadata } from "next"
import { prisma } from "@/lib/prisma"
import { listArticleImages, resolveArticleCover } from "@/lib/articleImages"
import { PageHeader } from "@/components/PageHeader"
import { ArrowRight, BookOpen, CalendarDays, Newspaper, Search } from "lucide-react"

export const metadata: Metadata = { title: "Articles" }

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q: rawQuery } = await searchParams
  const q = (Array.isArray(rawQuery) ? rawQuery[0] : rawQuery)?.trim().slice(0, 100) ?? ""
  // Every word must appear somewhere in the title, excerpt or body.
  const words = q.split(/\s+/).filter(Boolean).slice(0, 8)

  const published = {
    publishedAt: { not: null, lte: new Date() },
    NOT: { slug: { startsWith: "about-" } },
  }
  const [rows, total, images] = await Promise.all([
    prisma.article.findMany({
      where: {
        ...published,
        AND: words.map((word) => ({
          OR: [{ title: { contains: word } }, { excerpt: { contains: word } }, { body: { contains: word } }],
        })),
      },
      orderBy: [{ title: "asc" }, { slug: "asc" }],
      select: { id: true, slug: true, title: true, excerpt: true, coverUrl: true, publishedAt: true },
    }),
    prisma.article.count({ where: published }),
    listArticleImages(),
  ])
  const articles = rows.map((article) => ({ ...article, coverUrl: resolveArticleCover(article, images) }))

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader
        icon={Newspaper}
        eyebrow="Reflections & teachings"
        title="Articles"
        description="Essays, transcriptions and realisations drawn from the teachings of HH Haladhara Svāmī Mahārāja."
        crumbs={[{ label: "Home", href: "/" }, { label: "Articles" }]}
        meta={total ? [{ label: `${total} article${total !== 1 ? "s" : ""}`, icon: BookOpen }] : undefined}
      />

      {total > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <form action="/articles" method="GET" role="search" className="browse-search w-full sm:w-auto sm:flex-1">
            <Search size={16} aria-hidden="true" />
            <input type="search" name="q" defaultValue={q} maxLength={100} placeholder="Search articles…" aria-label="Search articles" />
            <button type="submit" className="btn-gold">Search</button>
          </form>
          {q && (
            <p className="text-xs font-semibold text-[var(--muted)]">
              {articles.length} article{articles.length !== 1 ? "s" : ""} for “<span className="text-[var(--foreground)]">{q}</span>”
            </p>
          )}
        </div>
      )}

      {total === 0 ? (
        <div className="empty-state flex flex-col items-center gap-3 py-16 text-center text-sm">
          <span className="lecture-icon"><Newspaper size={18} /></span>
          No articles have been published yet.
        </div>
      ) : articles.length === 0 ? (
        <div className="empty-state flex flex-col items-center gap-3 px-6 py-16 text-center text-sm">
          <span className="lecture-icon"><Search size={18} /></span>
          <p>No articles match “{q}”.</p>
          <Link href="/articles" className="pill-filter">Clear search</Link>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <Link key={article.slug} href={`/articles/${article.slug}`} className="article-card group">
              <div className="article-cover">
                {article.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={article.coverUrl} alt="" loading="lazy" />
                ) : (
                  <BookOpen size={42} />
                )}
                {article.publishedAt && (
                  <span className="article-date">
                    <CalendarDays size={11} />
                    {new Date(article.publishedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h2 className="article-title">{article.title}</h2>
                {article.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-6 text-[var(--muted)]">{article.excerpt}</p>}
                <span className="article-more">
                  Read article <ArrowRight size={14} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
