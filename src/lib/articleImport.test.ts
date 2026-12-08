import assert from "node:assert/strict"
import { test } from "node:test"
import { parseArticleRow } from "./articleImport"

test("parses rows with flexible headers and generates missing slugs", () => {
  assert.deepEqual(parseArticleRow({ " title ": " Śrī Gītā Talk ", body: "Text", "Cover URL": "https://x.com/a.jpg", Excerpt: "" }), {
    article: { title: "Śrī Gītā Talk", slug: "sri-gita-talk", body: "Text", excerpt: null, coverUrl: "https://x.com/a.jpg" },
  })
  assert.equal((parseArticleRow({ Title: "A", Slug: "My Custom_Slug", Body: "B" }) as { article: { slug: string } }).article.slug, "my-custom-slug")
  assert.equal((parseArticleRow({ Title: "Pure Devotee’s Mercy : The Kṛṣṇa's Way", Body: "B" }) as { article: { slug: string } }).article.slug, "pure-devotees-mercy-the-krsnas-way")
})

test("parses optional Published Date as a stable calendar day", () => {
  const publishedAt = (row: Record<string, string>) => (parseArticleRow({ Title: "A", Body: "B", ...row }) as { article: { publishedAt?: Date } }).article.publishedAt
  assert.equal(publishedAt({ "Published Date": "2025-06-04" })?.toISOString(), "2025-06-04T12:00:00.000Z")
  assert.equal(publishedAt({ "Published Date": "04/06/2025" })?.toISOString(), "2025-06-04T12:00:00.000Z")
  assert.equal(publishedAt({}), undefined)
  assert.match((parseArticleRow({ Title: "A", Body: "B", "Published Date": "2025-02-30" }) as { error: string }).error, /Published Date/)
})

test("rejects rows missing required fields, reserved slugs and bad cover URLs", () => {
  assert.match((parseArticleRow({ Body: "B" }) as { error: string }).error, /Title/)
  assert.match((parseArticleRow({ Title: "A" }) as { error: string }).error, /Body/)
  assert.match((parseArticleRow({ Title: "A", Body: "B", Slug: "about-us" }) as { error: string }).error, /reserved/)
  assert.match((parseArticleRow({ Title: "A", Body: "B", "Cover URL": "javascript:alert(1)" }) as { error: string }).error, /Cover URL/)
})
