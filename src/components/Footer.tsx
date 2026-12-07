"use client"

import { BrandLogo } from "@/components/BrandLogo"
import { Headphones } from "lucide-react"
import { usePathname } from "next/navigation"

const links = [
  {
    label: "YouTube",
    color: "youtube",
    description: "Video lectures",
    href: "https://www.youtube.com/@HaladharaSwami",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="4" />
        <path d="m10 9 6 3-6 3Z" fill="var(--social-color)" />
      </svg>
    ),
  },
  {
    label: "Telegram",
    color: "telegram",
    description: "Audio lectures",
    href: "https://t.me/HHHALADHARASWAMIAUDIOLECTURE",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M2 10.5 21.5 3l-3.4 18-6.2-4.8-3.3 3.2.7-5.6L18 6.5 7.2 12.8Z" />
      </svg>
    ),
  },
  {
    label: "WhatsApp",
    color: "whatsapp",
    description: "Official channel",
    href: "https://whatsapp.com/channel/0029VaCuEEl6LwHkZ5RePl21",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4.3 17.8a9 9 0 1 1 3 2.2L2 22Z" />
        <path d="m8 7 2 3-1.3 1.2a9.5 9.5 0 0 0 4.1 4.1L14 14l3 2c-.3 1.5-1.4 2.1-2.7 1.8-4.2-1-7.1-3.9-8.1-8.1C5.9 8.4 6.5 7.3 8 7Z" />
      </svg>
    ),
  },
  {
    label: "Facebook",
    color: "facebook",
    description: "Our community",
    href: "https://www.facebook.com/iskconpattamundai",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M14 22v-9h3l.5-4H14V7c0-1.2.4-2 2-2h2V1h-3c-3.5 0-5 2-5 5v3H7v4h3v9Z" />
      </svg>
    ),
  },
  {
    label: "Instagram",
    color: "instagram",
    description: "Photos & updates",
    href: "https://www.instagram.com/haladhara_swami/",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    label: "ISKCON Desire Tree",
    color: "archive",
    description: "Audio archive",
    href: "https://audio.iskcondesiretree.com/index.php?q=f&f=%2F02_-_ISKCON_Swamis%2FISKCON_Swamis_-_D_to_P%2FHis_Holiness_Haladhar_Swami",
    icon: <Headphones aria-hidden="true" />,
  },
]

export function Footer() {
  const pathname = usePathname()
  if (pathname.startsWith("/admin")) return null

  const archive = links.find(({ color }) => color === "archive")!
  const socials = links.filter((link) => link !== archive)
  const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"

  return (
    <footer className="site-footer hidden h-20 border-t border-[var(--border)] px-6 md:block lg:px-8">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-6">
        <div className="flex min-w-0 items-center gap-3">
          <BrandLogo animated={false} className="h-10 w-10" />
          <div className="min-w-0 leading-tight">
            <p className="font-iast text-base font-semibold tracking-[0.04em]">Vāṇī Saṃpuṭa</p>
            <p className="font-iast text-xs text-[var(--footer-muted)]">
              © 2027 HH Haladhara Svāmī
            </p>
          </div>
        </div>
        <nav aria-label="Social media and lecture channels" className="flex shrink-0 items-center gap-4">
          <h2 className="hidden text-xs font-semibold uppercase tracking-[0.18em] text-[var(--footer-muted)] lg:block">
            Stay connected
          </h2>
          <ul className="flex items-center gap-2">
            <li>
              <a
                href={archive.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${archive.label}: ${archive.description} (opens in a new tab)`}
                title={`${archive.label} - ${archive.description}`}
                className={`social-link social-link--archive flex h-11 items-center gap-2 rounded-full border pl-1 pr-3.5 transition-colors ${focusRing}`}
              >
                <span className="social-link__icon flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white [&_svg]:h-5 [&_svg]:w-5">
                  {archive.icon}
                </span>
                <span className="whitespace-nowrap text-sm font-semibold">{archive.description}</span>
              </a>
            </li>
            <li aria-hidden="true" className="mx-1 h-7 w-px bg-[var(--border)]" />
            {socials.map(({ label, description, href, icon, color }) => (
              <li key={href}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${label}: ${description} (opens in a new tab)`}
                  title={`${label} - ${description}`}
                  className={`social-icon social-link--${color} flex h-11 w-11 items-center justify-center rounded-full ${focusRing}`}
                >
                  <span className="social-link__icon flex h-10 w-10 items-center justify-center rounded-full text-white [&_svg]:h-5 [&_svg]:w-5">
                    {icon}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  )
}
