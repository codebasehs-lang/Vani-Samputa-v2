import assert from "node:assert/strict"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { test } from "node:test"
import { GET } from "./[language]/[filename]/route"

test("uploaded covers are served from language folders and unsafe paths are rejected", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "playlist-cover-test-"))
  const previous = process.cwd()
  try {
    const directory = path.join(root, "public", "playlists", "hindi")
    await mkdir(directory, { recursive: true })
    await writeFile(path.join(directory, "title-id.png"), Buffer.from("image"))
    process.chdir(root)
    const request = new Request("http://localhost/api/playlist-covers/hindi/title-id.png")
    const response = await GET(request, { params: Promise.resolve({ language: "hindi", filename: "title-id.png" }) })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get("content-type"), "image/png")
    assert.equal(await response.text(), "image")
    const invalid = await GET(request, { params: Promise.resolve({ language: "..", filename: "title-id.png" }) })
    assert.equal(invalid.status, 404)
    const missing = await GET(request, { params: Promise.resolve({ language: "hindi", filename: "missing.png" }) })
    assert.equal(missing.status, 404)
  } finally {
    process.chdir(previous)
    await rm(root, { recursive: true, force: true })
  }
})
