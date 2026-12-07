import type { CSSProperties, ReactNode } from "react"

/**
 * Section-wise devotional murals for the About page. Unlike the fixed page
 * murals (see src/lib/devotionalBackgrounds.ts), each image scrolls with its
 * own biography section. Visibility rules live in globals.css
 * (`.about-devotional-row`).
 */
const ABOUT_SECTION_BACKGROUNDS: Record<string, string> = {
  "about-hero": "/images/backgrounds/about/about-hero.webp",
  "about-his-holiness-haladhara-swami": "/images/backgrounds/about/spiritual-life.webp",
  "about-preaching-mission": "/images/backgrounds/about/preaching-mission.webp",
  "about-founder-of-taptajivanam": "/images/backgrounds/about/taptajivanam.webp",
}

export function AboutDevotionalSection({
  slug,
  variant = "section",
  className = "",
  children,
}: {
  slug: string
  /** "hero" renders the left/right halves of the artwork independently. */
  variant?: "section" | "hero"
  className?: string
  children: ReactNode
}) {
  const image = ABOUT_SECTION_BACKGROUNDS[slug]
  const style = image ? ({ "--about-background": `url("${image}")` } as CSSProperties) : undefined

  return (
    <div className="about-devotional-row" data-devotional={image ? variant : undefined} style={style}>
      <div className={`mx-auto max-w-6xl px-4 ${className}`.trim()}>{children}</div>
    </div>
  )
}
