import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import vm from "node:vm"
import ts from "typescript"
import React from "react"
import * as jsxRuntime from "react/jsx-runtime"

function load(filename, modules, globals = {}) {
  const exports = {}
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL(filename, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, {
    exports, Error, ...globals,
    require(name) {
      assert.ok(Object.hasOwn(modules, name), `Unexpected import: ${name}`)
      return modules[name]
    },
  })
  return exports
}

function nodes(element) {
  if (!element || typeof element !== "object") return []
  return [element, ...React.Children.toArray(element.props?.children).flatMap(nodes)]
}

for (const [kind, model, field, component] of [
  ["favorites", "userFavorite", "lectureId", "FavoriteButton"],
  ["playlist-favorites", "userPlaylistFavorite", "playlistId", "PlaylistFavoriteButton"],
]) {
  test(`${kind}: saved and removed items are persisted and invalidate profile and favorites`, async () => {
    let saved = null
    const invalidated = []
    const route = load(`../app/api/${kind}/route.ts`, {
      "next/server": { NextResponse: Response },
      "next/cache": { revalidatePath: (path) => invalidated.push(path) },
      "@/auth": { auth: async () => ({ user: { email: "test@example.com" } }) },
      "@/lib/prisma": { prisma: {
        user: { findUnique: async () => ({ id: "user" }) },
        [model]: {
          findUnique: async ({ where }) => {
            assert.equal(where[`userId_${field}`][field], "item")
            return saved
          },
          create: async ({ data }) => { saved = { id: "favorite", ...data } },
          delete: async () => { saved = null },
          findMany: async ({ where }) => {
            assert.equal(where.userId, "user")
            return saved ? [saved] : []
          },
        },
      } },
    })
    const request = () => ({ json: async () => ({ [field]: "item" }) })
    assert.deepEqual(await (await route.POST(request())).json(), { favorited: true })
    assert.equal(saved.userId, "user")
    assert.deepEqual(await (await route.GET()).json(), ["item"])
    assert.deepEqual(await (await route.POST(request())).json(), { favorited: false })
    assert.deepEqual(await (await route.GET()).json(), [])
    assert.deepEqual(invalidated, ["/favorites", "/profile", "/favorites", "/profile"])
  })

  function buttonHarness(fetchImpl) {
    const state = []
    const effects = []
    const calls = []
    let cursor = 0
    const session = { user: { email: "test@example.com" } }
    const exports = load(`./${component}.tsx`, {
      react: {
        useState(initial) {
          const index = cursor++
          if (!(index in state)) state[index] = initial
          return [state[index], (value) => { state[index] = value }]
        },
        useEffect(effect, deps) {
          const index = cursor++
          if (!state[index] || deps.some((dep, i) => dep !== state[index][i])) {
            state[index] = deps
            effects.push(effect)
          }
        },
      },
      "react/jsx-runtime": jsxRuntime,
      "next-auth/react": { useSession: () => ({ data: session }) },
      "next/navigation": { useRouter: () => ({ refresh: () => calls.push("refresh") }) },
      "lucide-react": { Heart: () => null },
      sonner: { toast: { error: (message) => calls.push(message) } },
    }, { fetch: fetchImpl })
    function render() {
      cursor = 0
      return exports[component]({ [field]: "item" })
    }
    return {
      render, calls,
      async mount() {
        render()
        effects.splice(0).forEach((effect) => effect())
        await new Promise((resolve) => setImmediate(resolve))
      },
    }
  }

  test(`${kind}: heart changes only after success and refreshes cached pages on save and removal`, async () => {
    let saved = false
    const app = buttonHarness(async (url, options) => {
      assert.equal(url, `/api/${kind}`)
      if (!options) return Response.json([])
      assert.equal(JSON.parse(options.body)[field], "item")
      saved = !saved
      return Response.json({ favorited: saved })
    })
    await app.mount()
    for (const expected of [true, false]) {
      await app.render().props.onClick()
      assert.equal(app.render().props["aria-pressed"], expected)
      assert.equal(app.render().props.disabled, false)
    }
    assert.deepEqual(app.calls, ["refresh", "refresh"])
  })

  test(`${kind}: HTTP and network errors preserve saved state, report failure and allow retry`, async () => {
    for (const networkError of [false, true]) {
      const app = buttonHarness(async (_url, options) => {
        if (!options) return Response.json(["item"])
        if (networkError) throw new Error("Offline")
        return Response.json({ error: "Save failed" }, { status: 500 })
      })
      await app.mount()
      await app.render().props.onClick()
      assert.equal(app.render().props["aria-pressed"], true)
      assert.equal(app.render().props.disabled, false)
      assert.equal(app.calls.length, 1)
      assert.match(app.calls[0], /Could not update/)
    }
  })
}

const pageModules = (prisma) => ({
  "react/jsx-runtime": jsxRuntime,
  "@/auth": { auth: async () => ({ user: { email: "test@example.com" } }) },
  "@/lib/prisma": { prisma },
  "next/navigation": { redirect: () => { throw new Error("Unexpected redirect") } },
  "next/link": { default: () => null },
  "lucide-react": Object.fromEntries(
    ["ArrowLeft", "ChevronRight", "Headphones", "Heart", "ListMusic", "Play", "Video"].map((name) => [name, () => null]),
  ),
  "@/components/PageHeader": { PageHeader: () => null },
  "@/components/LectureThumbnail": { LectureThumbnail: () => null },
  "@/lib/youtube": { youtubeThumbnailUrl: (id) => `yt:${id}` },
})

test("profile favorites count includes both lectures and playlists", async () => {
  const page = load("../app/profile/page.tsx", pageModules({
    user: { findUnique: async ({ include }) => {
      assert.equal(include._count.select.playlistFavorites, true)
      return { name: "Test", _count: { favorites: 2, playlistFavorites: 3, history: 0, notes: 0 } }
    } },
  }))
  const tree = nodes(await page.default())
  const stat = tree.find((node) => node.props.href === "/favorites")
  assert.equal(nodes(stat).find((node) => node.type === "p").props.children, 5)
})

test("playlist-only favorites open Playlists by default while explicit tab choices are respected", async () => {
  const page = load("../app/favorites/page.tsx", pageModules({
    user: { findUnique: async () => ({ id: "user" }) },
    userFavorite: { findMany: async () => [] },
    userPlaylistFavorite: { findMany: async () => [
      { playlist: { id: "playlist", title: "Saved playlist", mediaType: "AUDIO", _count: { lectures: 2 } } },
    ] },
  }))
  for (const tab of [undefined, "lectures", "playlists"]) {
    const tree = nodes(await page.default({ searchParams: Promise.resolve({ tab }) }))
    const playlistTab = tree.find((node) => node.props.href === "/favorites?tab=playlists")
    assert.equal(playlistTab.props["data-active"], tab !== "lectures")
    assert.equal(tree.some((node) => node.props.href === "/audio/playlist/playlist"), tab !== "lectures")
  }
})
