export type DevotionalBackgroundConfig = {
  /** Stable key, exposed as data-devotional for page-specific styling. */
  key: string
  /** Route this artwork belongs to; matches the route itself and its sub-routes ("/" matches only the homepage). */
  route: string
  /** Light-mode artwork. */
  light: string
  /** Optional dark-mode artwork; without it dark mode keeps the plain theme background. */
  dark?: string
  /** Solid paper tone of the light artwork, shown while the image loads. */
  paper: string
}

const DIR = "/images/backgrounds"

// Add Books/About (or any other route) here once its artwork exists.
export const DEVOTIONAL_BACKGROUNDS: DevotionalBackgroundConfig[] = [
  { key: "home", route: "/", light: `${DIR}/home-background.webp`, dark: `${DIR}/home-background-dark.webp`, paper: "#faf7f9" },
  { key: "audio", route: "/audio", light: `${DIR}/audio-background.webp`, paper: "#fcfafa" },
  { key: "video", route: "/video", light: `${DIR}/video-background.webp`, paper: "#fbf7f8" },
  { key: "articles", route: "/articles", light: `${DIR}/articles-background.webp`, paper: "#faf6f7" },
  { key: "programs", route: "/events", light: `${DIR}/programs-background.webp`, paper: "#fcf8f8" },
  { key: "live", route: "/live", light: `${DIR}/live-background.webp`, paper: "#fcf8f7" },
]

export function getDevotionalBackground(pathname: string): DevotionalBackgroundConfig | null {
  return (
    DEVOTIONAL_BACKGROUNDS.find(({ route }) =>
      route === "/" ? pathname === "/" : pathname === route || pathname.startsWith(`${route}/`),
    ) ?? null
  )
}
