import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import Link from "next/link"
import type { Metadata } from "next"
import { ArrowRight, BookHeart, History, NotebookPen, Settings, Shield, UserRound } from "lucide-react"
import { PageHeader } from "@/components/PageHeader"

export const metadata: Metadata = { title: "Profile" }

export default async function ProfilePage() {
  const session = await auth()
  if (!session?.user?.email) redirect("/login")

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: {
      _count: { select: { favorites: true, playlistFavorites: true, history: true, notes: true } },
    },
  })
  if (!user) redirect("/login")

  const links = [
    { href: "/favorites", label: "Favorites", detail: "Your saved lectures and playlists", Icon: BookHeart },
    { href: "/history", label: "Listening History", detail: "Pick up where you left off", Icon: History },
    { href: "/notes", label: "Notes", detail: "Your notes from saved lectures", Icon: NotebookPen },
    { href: "/settings", label: "Settings", detail: "Appearance and playback preferences", Icon: Settings },
    ...(user.role === "ADMIN" ? [{ href: "/admin", label: "Admin Dashboard", detail: "Manage Vāṇī Saṃpuṭa content", Icon: Shield }] : []),
  ]

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <PageHeader
        icon={UserRound}
        eyebrow="Your account"
        title={user.name ?? "Devotee"}
        description={user.email}
        meta={user.role === "ADMIN" ? [{ label: "Administrator", icon: Shield }] : [{ label: "Listener", icon: UserRound }]}
        crumbs={[{ label: "Home", href: "/" }, { label: "Profile" }]}
      >
        {user.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.image}
            alt=""
            className="h-12 w-12 rounded-full border-2 border-[#e9c977]/70 object-cover shadow-lg sm:ml-auto sm:h-14 sm:w-14"
          />
        )}
      </PageHeader>

      {/* Account summary */}
      <section aria-label="Account activity">
        <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[var(--muted)]">Your activity</h2>
        <div className="surface-panel mb-8 grid grid-cols-3 divide-x divide-[var(--border)] overflow-hidden">
        {[
          { href: "/favorites", label: "Favorites", value: user._count.favorites + user._count.playlistFavorites, Icon: BookHeart },
          { href: "/history", label: "Listened", value: user._count.history, Icon: History },
          { href: "/notes", label: "Notes", value: user._count.notes, Icon: NotebookPen },
        ].map(({ href, label, value, Icon }) => (
          <Link
            key={label}
            href={href}
            className="group flex flex-col items-center px-2 py-4 text-center transition-colors hover:bg-[var(--accent)]/5 sm:px-4 sm:py-5"
          >
            <Icon size={17} className="mb-1.5 text-[#b79249] transition-transform group-hover:-translate-y-0.5" />
            <p className="text-2xl font-bold tabular-nums" style={{ color: "var(--stat-number)" }}>{value}</p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)] sm:text-xs">{label}</p>
          </Link>
        ))}
        </div>
      </section>

      <section aria-label="Profile links">
        <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[var(--muted)]">Your space</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {links.map(({ href, label, detail, Icon }) => (
            <Link
              key={href}
              href={href}
              className="profile-link surface-card group flex items-center gap-4 p-4 sm:p-5"
            >
              <span className="profile-link-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <Icon size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-[var(--foreground)]">{label}</span>
                <span className="mt-0.5 block text-xs text-[var(--muted)]">{detail}</span>
              </span>
              <ArrowRight size={17} className="profile-link-arrow shrink-0" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
