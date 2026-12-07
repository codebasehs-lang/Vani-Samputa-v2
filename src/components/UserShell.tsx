"use client"

import { usePathname } from "next/navigation"
import { DevotionalBackground } from "@/components/DevotionalBackground"
import { getDevotionalBackground } from "@/lib/devotionalBackgrounds"

// Admin manages its own full-bleed shell/background, so it opts out here.
export function UserShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  if (pathname.startsWith("/admin")) return <>{children}</>

  const background = getDevotionalBackground(pathname)

  return (
    <div
      className="user-shell-bg min-h-full"
      data-devotional={background?.key}
      data-devotional-dark={background?.dark ? "true" : undefined}
    >
      {background && <DevotionalBackground background={background} />}
      {children}
    </div>
  )
}
