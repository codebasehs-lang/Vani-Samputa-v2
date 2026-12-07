import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import vm from "node:vm"
import ts from "typescript"

function load(filename, modules = {}) {
  const exports = {}
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL(filename, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, {
    exports,
    require(name) {
      assert.ok(Object.hasOwn(modules, name), `Unexpected import: ${name}`)
      return modules[name]
    },
  })
  return exports
}

const trackHelpers = load("../../../../../lib/playlistTrack.ts")

test("playlist playback API returns every ordered lecture with playable URLs and playlist context", async () => {
  const calls = []
  const route = load("./route.ts", {
    "next/server": { NextResponse: Response },
    "@/lib/playlistTrack": trackHelpers,
    "@/lib/prisma": { prisma: { playlist: { findUnique: async (args) => {
      calls.push(args)
      return {
        id: "playlist",
        coverUrl: "/cover.jpg",
        lectures: [
          { id: "audio", title: "Audio", url: "private-audio-source", duration: 100, mediaType: "AUDIO", thumbnail: null },
          { id: "video", title: "Video", url: "youtube-id", duration: null, mediaType: "VIDEO", thumbnail: "/video.jpg" },
        ],
      }
    } } } },
  })
  const response = await route.GET(new Request("http://localhost"), { params: Promise.resolve({ id: "playlist" }) })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), [
    { id: "audio", title: "Audio", url: "/api/audio/audio", duration: 100, mediaType: "AUDIO", playlistId: "playlist", playlistCoverUrl: "/cover.jpg" },
    { id: "video", title: "Video", url: "youtube-id", mediaType: "VIDEO", thumbnail: "/video.jpg", playlistId: "playlist" },
  ])
  assert.equal(calls[0].where.id, "playlist")
  assert.equal(calls[0].select.lectures.orderBy.sortOrder, "asc")
  assert.equal(calls[0].select.lectures.take, undefined, "the playlist must not be truncated")
})

test("missing playlists return 404 rather than a successful empty queue", async () => {
  const route = load("./route.ts", {
    "next/server": { NextResponse: Response },
    "@/lib/playlistTrack": trackHelpers,
    "@/lib/prisma": { prisma: { playlist: { findUnique: async () => null } } },
  })
  const response = await route.GET(new Request("http://localhost"), { params: Promise.resolve({ id: "missing" }) })
  assert.equal(response.status, 404)
  assert.deepEqual(await response.json(), { error: "Playlist not found" })
})
