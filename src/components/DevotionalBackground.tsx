import type { CSSProperties } from "react"
import type { DevotionalBackgroundConfig } from "@/lib/devotionalBackgrounds"

// Decorative, viewport-fixed mural. The URLs are only handed to CSS as custom
// properties; globals.css decides when (theme / viewport) to actually paint
// them, so mobile and unsupported themes never download the image.
export function DevotionalBackground({ background }: { background: DevotionalBackgroundConfig }) {
  const style = {
    "--devotional-light": `url("${background.light}")`,
    "--devotional-dark": background.dark ? `url("${background.dark}")` : "none",
    "--devotional-paper": background.paper,
  } as CSSProperties

  return <div aria-hidden="true" className="devotional-bg" data-page={background.key} style={style} />
}
