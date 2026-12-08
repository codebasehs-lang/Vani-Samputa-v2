import assert from "node:assert/strict"
import { test } from "node:test"
import { resolveArticleCover, validArticleImageId } from "./articleImages"

test("folder image wins over Cover URL, which is the fallback", () => {
  const images = new Map([["abc123", { file: "abc123.webp", version: 42 }]])
  assert.equal(resolveArticleCover({ id: "abc123", coverUrl: "https://x.test/a.jpg" }, images), "/api/article-images/abc123?v=42")
  assert.equal(resolveArticleCover({ id: "other", coverUrl: " https://x.test/a.jpg " }, images), "https://x.test/a.jpg")
  assert.equal(resolveArticleCover({ id: "other", coverUrl: "  " }, images), null)
})

test("article image ids cannot escape the folder", () => {
  assert.equal(validArticleImageId("cmxee1x8a001etkmiwltfujr8"), true)
  assert.equal(validArticleImageId("../secret"), false)
  assert.equal(validArticleImageId("a.b"), false)
})
