import { AdminFeedbackList, type AdminFeedbackItem } from "@/components/admin/AdminFeedbackList"
import { AdminPageHeader } from "@/components/admin/AdminPageHeader"
import { ADMIN_COLORS } from "@/lib/adminColors"
import { prisma } from "@/lib/prisma"
import { MessageSquareWarning } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = { title: "Lecture Feedback" }

const TABS = [
  { value: "open", label: "Open", status: "OPEN" },
  { value: "resolved", label: "Resolved", status: "RESOLVED" },
  { value: "all", label: "All", status: undefined },
] as const

const PAGE_SIZE = 25

export default async function AdminFeedbackPage(
  { searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }
) {
  const { status: statusParam, page: pageParam } = await searchParams
  const tab = TABS.find((t) => t.value === statusParam) ?? TABS[0]
  const page = Math.max(1, Number(pageParam) || 1)
  const where = tab.status ? { status: tab.status } : {}

  const [items, total, openCount, resolvedCount] = await Promise.all([
    prisma.lectureFeedback.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true, category: true, message: true, positionS: true, status: true, createdAt: true,
        user: { select: { name: true, email: true } },
        lecture: {
          select: {
            id: true, title: true, mediaType: true, language: true, playlistId: true,
            playlist: { select: { title: true } },
          },
        },
      },
    }),
    prisma.lectureFeedback.count({ where }),
    prisma.lectureFeedback.count({ where: { status: "OPEN" } }),
    prisma.lectureFeedback.count({ where: { status: "RESOLVED" } }),
  ])
  const counts = { open: openCount, resolved: resolvedCount, all: openCount + resolvedCount }
  const pages = Math.ceil(total / PAGE_SIZE)
  const feedback: AdminFeedbackItem[] = items.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() }))

  return (
    <div>
      <AdminPageHeader
        title="Lecture Feedback"
        section="Workspace"
        Icon={MessageSquareWarning}
        color={ADMIN_COLORS.feedback}
        detail={`${openCount.toLocaleString()} open · suggestions from signed-in listeners`}
      />

      <nav aria-label="Feedback status" className="mb-4 flex flex-wrap gap-2 text-xs">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={`/admin/feedback?status=${t.value}`}
            aria-current={t.value === tab.value ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 font-medium transition-colors ${t.value === tab.value
              ? "admin-gradient-accent text-white"
              : "border border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
          >
            {t.label} <span className="tabular-nums opacity-80">({counts[t.value].toLocaleString()})</span>
          </Link>
        ))}
      </nav>

      <AdminFeedbackList items={feedback} emptyLabel={tab.value === "open" ? "No open feedback — all caught up!" : "No feedback here yet."} />

      {pages > 1 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {Array.from({ length: pages }, (_, i) => (
            <Link
              key={i}
              href={`/admin/feedback?status=${tab.value}&page=${i + 1}`}
              aria-current={page === i + 1 ? "page" : undefined}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${page === i + 1
                ? "admin-gradient-accent text-white"
                : "border border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
            >
              {i + 1}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
