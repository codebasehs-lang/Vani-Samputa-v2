import { notFound } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, CalendarDays, Clock } from "lucide-react"
import type { Metadata } from "next"
import { prisma } from "@/lib/prisma"
import { isAboutSlug } from "@/lib/aboutContent"
import { listArticleImages, resolveArticleCover } from "@/lib/articleImages"

function renderInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : <span key={index}>{part}</span>
  )
}

function renderMarkdown(body: string) {
  return body.split(/\r?\n/).map((line, index) => {
    if (!line.trim()) return <div key={index} className="h-4" />
    if (line.startsWith("### ")) return <h3 key={index} className="mt-6 text-lg font-semibold">{renderInline(line.slice(4))}</h3>
    if (line.startsWith("## ")) return <h2 key={index} className="mt-8 text-2xl font-semibold">{renderInline(line.slice(3))}</h2>
    if (line.startsWith("# ")) return <h2 key={index} className="mt-8 text-2xl font-semibold">{renderInline(line.slice(2))}</h2>
    if (line.startsWith("- ")) return <li key={index} className="ml-5 list-disc leading-7">{renderInline(line.slice(2))}</li>
    return <p key={index} className="leading-8">{renderInline(line)}</p>
  })
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  if (isAboutSlug(slug)) {
    return { title: "Article" }
  }
  const article = await prisma.article.findUnique({ where: { slug }, select: { title: true, excerpt: true } })
  return { title: article?.title ?? "Article", description: article?.excerpt ?? undefined }
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (isAboutSlug(slug)) notFound()
  const article = await prisma.article.findFirst({
    where: { slug, publishedAt: { not: null, lte: new Date() } },
  })
  if (!article) notFound()
  const coverUrl = resolveArticleCover(article, await listArticleImages())

  const words = article.body.split(/\s+/).filter(Boolean).length
  const readMinutes = Math.max(1, Math.round(words / 200))
  const publishedLabel = article.publishedAt
    ? new Date(article.publishedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : null

  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/articles" className="section-action mb-5">
        <ArrowLeft size={14} /> All articles
      </Link>
      {coverUrl ? (
        <header className="reading-cover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={coverUrl} alt="" />
          {/* The cover artwork already shows the title, so it is only kept for screen readers and SEO. */}
          <h1 className="sr-only">{article.title}</h1>
          <div className="reading-cover-meta">
            <span className="reading-cover-chip reading-cover-chip-eyebrow">Teachings</span>
            {publishedLabel && <span className="reading-cover-chip"><CalendarDays size={13} />{publishedLabel}</span>}
            <span className="reading-cover-chip"><Clock size={13} />{readMinutes} min read</span>
          </div>
        </header>
      ) : (
        <header className="reading-head reading-head-plain">
          <p className="section-eyebrow mb-2">Teachings</p>
          <h1 className="reading-title">{article.title}</h1>
          <div className="mt-4 flex flex-wrap gap-2">
            {publishedLabel && <span className="event-meta"><CalendarDays size={13} />{publishedLabel}</span>}
            <span className="event-meta"><Clock size={13} />{readMinutes} min read</span>
          </div>
          <div className="reading-rule" />
        </header>
      )}
      <div className="reading-paper">
        <div className="prose-vani">{renderMarkdown(article.body)}</div>
        <div className="about-divider mt-10" aria-hidden="true">✦</div>
      </div>
    </article>
  )
}
