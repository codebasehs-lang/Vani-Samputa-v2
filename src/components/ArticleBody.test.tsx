import assert from "node:assert/strict"
import { test } from "node:test"
import { renderToStaticMarkup } from "react-dom/server"
import { ArticleBody } from "./ArticleBody"

test("turns a pasted YouTube live URL into an external link without changing its query", () => {
  const html = renderToStaticMarkup(
    <ArticleBody body="Watch the full lecture: https://youtube.com/live/abcdefghijk?feature=share&t=10" />,
  )

  assert.match(html, /Watch the full lecture: <a href="https:\/\/youtube\.com\/live\/abcdefghijk\?feature=share&amp;t=10" target="_blank" rel="noopener noreferrer">/)
})

test("links short and watch URLs inside formatted prose without including punctuation", () => {
  const html = renderToStaticMarkup(
    <ArticleBody body="**First: (https://youtu.be/abcdefghijk).** Then https://www.youtube.com/watch?v=abcdefghijk." />,
  )

  assert.match(html, /<strong>First: \(<a href="https:\/\/youtu\.be\/abcdefghijk"[^>]*>[^<]+<\/a>\)\.<\/strong>/)
  assert.match(html, /Then <a href="https:\/\/www\.youtube\.com\/watch\?v=abcdefghijk"[^>]*>[^<]+<\/a>\./)
})

test("leaves non-YouTube and lookalike URLs as plain text", () => {
  const html = renderToStaticMarkup(
    <ArticleBody body="https://youtube.com.example.org/video https://example.org/https://youtube.com/video javascript:https://youtube.com/video" />,
  )

  assert.doesNotMatch(html, /<a\b/)
  assert.match(html, /https:\/\/youtube\.com\.example\.org\/video/)
})
