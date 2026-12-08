import { AdminArticlesTable } from "@/components/admin/AdminArticlesTable"
import { AdminPageHeader } from "@/components/admin/AdminPageHeader"
import { ADMIN_COLORS } from "@/lib/adminColors"
import { prisma } from "@/lib/prisma"
import { listArticleImages, resolveArticleCover } from "@/lib/articleImages"
import { Newspaper, Upload } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = { title: "Articles" }

export default async function AdminArticlesPage() {
  const [articles, images] = await Promise.all([
    prisma.article.findMany({
      where: { NOT: { slug: { startsWith: "about-" } } },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, slug: true, excerpt: true, coverUrl: true, publishedAt: true, updatedAt: true },
    }),
    listArticleImages(),
  ])

  return (
    <div>
      <AdminPageHeader title="Articles" section="Publishing" Icon={Newspaper} color={ADMIN_COLORS.articles} detail={`${articles.length} articles`} actions={
        <Link
          href="/admin/articles/import"
          className="flex items-center gap-2 rounded-md border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--admin-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <Upload size={16} />Import Excel
        </Link>
      } />

      <AdminArticlesTable
        articles={articles.map((a) => ({
          ...a,
          imageUrl: resolveArticleCover(a, images),
          publishedAt: a.publishedAt?.toISOString() ?? null,
          updatedAt: a.updatedAt.toISOString(),
        }))}
      />
    </div>
  )
}
