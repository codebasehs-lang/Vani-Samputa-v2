import type { ReactNode } from "react"

const youtubeLinkPattern = /(^|[\s([<"'“‘])(https?:\/\/(?:(?:www\.|m\.)?youtube\.com|youtu\.be)\/[^\s()[\]{}<>"'“”‘’]+)/gi

function renderYouTubeLinks(text: string) {
  const parts: ReactNode[] = []
  let end = 0

  for (const match of text.matchAll(youtubeLinkPattern)) {
    const [, prefix, candidate] = match
    const url = candidate.replace(/[.,!?;:]+$/, "")
    const start = match.index + prefix.length
    parts.push(
      text.slice(end, start),
      <a key={start} href={url} target="_blank" rel="noopener noreferrer">{url}</a>,
    )
    end = start + url.length
  }

  parts.push(text.slice(end))
  return parts
}

function renderInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={index}>{renderYouTubeLinks(part.slice(2, -2))}</strong>
      : <span key={index}>{renderYouTubeLinks(part)}</span>
  )
}

export function ArticleBody({ body }: { body: string }) {
  return (
    <div className="prose-vani">
      {body.split(/\r?\n/).map((line, index) => {
        if (!line.trim()) return <div key={index} className="h-4" />
        if (line.startsWith("### ")) return <h3 key={index} className="mt-6 text-lg font-semibold">{renderInline(line.slice(4))}</h3>
        if (line.startsWith("## ")) return <h2 key={index} className="mt-8 text-2xl font-semibold">{renderInline(line.slice(3))}</h2>
        if (line.startsWith("# ")) return <h2 key={index} className="mt-8 text-2xl font-semibold">{renderInline(line.slice(2))}</h2>
        if (line.startsWith("- ")) return <li key={index} className="ml-5 list-disc leading-7">{renderInline(line.slice(2))}</li>
        return <p key={index} className="leading-8">{renderInline(line)}</p>
      })}
    </div>
  )
}
