import assert from "node:assert/strict"
import { test } from "node:test"
import { playlistCoverImageType, playlistCoverSlug, validPlaylistCoverUrl } from "./playlistCovers"

test("playlist cover URLs allow web URLs and public paths but not unsafe schemes", () => {
  for (const value of ["https://example.com/image.jpg", "http://example.com/a.png", "/playlists/hindi/cover.jpg"]) {
    assert.equal(validPlaylistCoverUrl(value), true)
  }
  for (const value of ["", "//example.com/a.png", "javascript:alert(1)", "data:image/png;base64,abc", "https://user:pass@example.com/a", "a".repeat(256), "/\\example.com/a"]) {
    assert.equal(validPlaylistCoverUrl(value), false)
  }
})

test("uploaded cover filenames are safe even for non-Latin titles", () => {
  assert.equal(playlistCoverSlug("Bhagavad Gita / Chapter 1"), "bhagavad-gita-chapter-1")
  assert.equal(playlistCoverSlug("हिंदी"), "playlist")
  assert.equal(playlistCoverSlug("a".repeat(100)).length, 60)
  assert.equal(playlistCoverSlug(`${"a".repeat(59)} b`), "a".repeat(59))
})

test("image types are detected from contents, not filenames", () => {
  assert.equal(playlistCoverImageType(Uint8Array.from([0xff, 0xd8, 0xff])), "jpg")
  assert.equal(playlistCoverImageType(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])), "png")
  assert.equal(playlistCoverImageType(Buffer.from("RIFF0000WEBP")), "webp")
  assert.equal(playlistCoverImageType(Buffer.from("<svg></svg>")), null)
  assert.equal(playlistCoverImageType(Uint8Array.from([137, 80, 78])), null)
})
