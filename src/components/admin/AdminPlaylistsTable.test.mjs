import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { File } from "node:buffer"
import { test } from "node:test"
import vm from "node:vm"
import ts from "typescript"
import React from "react"
import * as jsxRuntime from "react/jsx-runtime"

const playlists = [
  { id: "one", title: "English Bhagavatam", language: "English", mediaType: "VIDEO", coverUrl: "/api/playlist-covers/english/cover.png", categories: [{ name: "Bhagavatam" }], _count: { lectures: 2 } },
  { id: "two", title: "Hindi Bhagavatam", language: "Hindi", mediaType: "AUDIO", coverUrl: null, categories: [{ name: "Bhagavatam" }], _count: { lectures: 3 } },
  { id: "three", title: "English Holy Name", language: "English", mediaType: "AUDIO", coverUrl: "https://example.com/cover.jpg", categories: [], _count: { lectures: 0 } },
]

// Exercise the component's state and event handlers without adding a DOM test dependency.
async function setup({ failLoad = false, failMutation = false, editCover = false } = {}) {
  let state = []
  const effects = []
  const requests = []
  const messages = []
  const previews = []
  let pickerClicks = 0
  let cursor = 0
  let mounted = false
  function ConfirmDialog() {}
  function PlaylistLectures() {}
  const modules = {
    react: {
      ...React,
      useState(initial) {
        const index = cursor++
        if (!(index in state)) state[index] = initial
        const values = state
        return [values[index], (value) => { values[index] = typeof value === "function" ? value(values[index]) : value }]
      },
      useRef(initial) {
        const index = cursor++
        if (!(index in state)) state[index] = { current: initial }
        return state[index]
      },
      useEffect(effect) { if (!mounted) effects.push(effect) },
      useCallback(callback) { return callback },
    },
    "react/jsx-runtime": jsxRuntime,
    sonner: { toast: { success: (message) => messages.push(message), error: (message) => messages.push(message) } },
    "lucide-react": { Check: () => null, CheckCircle2: () => null, ChevronDown: () => null, ImageIcon: () => null, ImagePlus: () => null, Link2: () => null, Pencil: () => null, Trash2: () => null, UploadCloud: () => null, X: () => null },
    "@/components/admin/ConfirmDialog": { ConfirmDialog },
    "@/components/admin/PlaylistLectures": { PlaylistLectures },
    "@/components/LectureThumbnail": { LectureThumbnail: () => null },
    "next/navigation": { useRouter: () => ({ refresh() {} }) },
  }
  const code = ts.transpileModule(readFileSync(new URL("./AdminPlaylistsTable.tsx", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const exports = {}
  vm.runInNewContext(code, {
    exports,
    Error,
    AbortController,
    File,
    FormData,
    URL: {
      createObjectURL(file) { previews.push(file); return "blob:cover-preview" },
      revokeObjectURL() {},
    },
    document: {
      addEventListener() {},
      removeEventListener() {},
      createElement: () => ({
        getContext: () => ({ drawImage() {} }),
        toBlob: (callback, type) => callback(new Blob(["compressed"], { type })),
      }),
    },
    createImageBitmap: async () => ({ width: 2000, height: 1000, close() {} }),
    fetch: async (url, options = {}) => {
      requests.push({ url, ...options })
      if (options.method) {
        if (failMutation) return Response.json({ error: "Request failed" }, { status: 500 })
        if (url.endsWith("/cover")) {
          return Response.json({ ...playlists[0], coverUrl: "/api/playlist-covers/english/new-cover.webp" })
        }
        if (options.method === "PATCH") {
          const { id, title, categories } = JSON.parse(options.body)
          const playlist = playlists.find((item) => item.id === id)
          return Response.json({
            ...playlist,
            ...(title === undefined ? {} : { title }),
            categories: categories ? categories.map((name) => ({ name })) : playlist.categories,
          })
        }
        return Response.json({ ok: true, deletedLectures: 2 })
      }
      if (failLoad) throw new Error("Connection lost")
      return Response.json(url.endsWith("/categories") ? [{ name: "Bhagavatam" }, { name: "Holy Name" }] : playlists)
    },
    require(name) {
      assert.ok(Object.hasOwn(modules, name), `Unexpected import: ${name}`)
      return modules[name]
    },
  })
  let renderComponent = () => exports.AdminPlaylistsTable()
  function render() {
    cursor = 0
    const element = renderComponent()
    for (const node of nodes(element)) {
      if (node.type === "input" && node.props.type === "file") {
        node.props.ref.current = { click: () => { pickerClicks++ } }
      }
    }
    return element
  }
  function nodes(element = render()) {
    if (!element || typeof element !== "object") return []
    return [element, ...React.Children.toArray(element.props?.children).flatMap((child) => nodes(child))]
  }
  render()
  mounted = true
  for (const effect of effects) effect()
  const flush = () => new Promise((resolve) => setImmediate(resolve))
  await flush()
  if (editCover) {
    nodes().find((node) => node.props["aria-label"] === `Edit thumbnail for ${playlists[0].title}`).props.onClick()
    const editor = nodes().find((node) => node.type.name === "PlaylistCoverEditor")
    state = []
    effects.length = 0
    mounted = false
    renderComponent = () => editor.type(editor.props)
    render()
    mounted = true
    for (const effect of effects) effect()
  }
  return {
    nodes,
    requests,
    messages,
    flush,
    previews,
    pickerClicks: () => pickerClicks,
    fileInput: () => nodes().find((node) => node.type === "input" && node.props.type === "file"),
    dropZone: () => nodes().find((node) => node.props.onDrop),
    button: (label) => nodes().find((node) => node.type === "button" &&
      (node.props["aria-label"] === label || React.Children.toArray(node.props.children).some((child) => typeof child === "string" && child.trim() === label))),
    select: (index, value) => nodes().filter((node) => node.type === "select")[index].props.onChange({ target: { value } }),
    search: (value) => nodes().find((node) => node.type === "input").props.onChange({ target: { value } }),
    titles: () => nodes().filter((node) => node.type === "span" && typeof node.props.children === "string" && playlists.some((p) => p.title === node.props.children)).map((node) => node.props.children),
    dialog: () => nodes().find((node) => node.type === ConfirmDialog).props,
    deleteButton: () => nodes().find((node) => node.type === "button" && node.props["aria-label"]?.startsWith("Delete playlist")),
    panel: () => nodes().find((node) => node.type === PlaylistLectures),
    thumbnailButton: (id) => nodes().find((node) => node.type === "button" && node.props["aria-label"] === `Edit thumbnail for ${playlists.find((playlist) => playlist.id === id).title}`),
    coverEditor: () => nodes().find((node) => node.type.name === "PlaylistCoverEditor").props,
  }
}

test("title, language, type and category filters combine and can be cleared", async () => {
  const app = await setup()
  assert.equal(app.titles().length, 3)
  app.search("  BHAGAVATAM  ")
  assert.deepEqual(app.titles(), ["English Bhagavatam", "Hindi Bhagavatam"])
  app.select(0, "English")
  app.select(1, "VIDEO")
  app.select(2, "Bhagavatam")
  assert.deepEqual(app.titles(), ["English Bhagavatam"])
  app.select(1, "AUDIO")
  assert.deepEqual(app.titles(), [])
  assert.ok(app.nodes().some((node) => node.props.children === "No playlists match your filters."))
  app.nodes().find((node) => node.type === "button" && node.props.children === "Clear filters").props.onClick()
  assert.equal(app.titles().length, 3)
  app.select(2, "__uncategorized__")
  assert.deepEqual(app.titles(), ["English Holy Name"])
})

test("delete requires confirmation, cancellation does not send a request, and success removes only its row", async () => {
  const app = await setup()
  app.deleteButton().props.onClick()
  assert.equal(app.dialog().open, true)
  assert.match(app.dialog().description, /all its associated lectures \(currently 2\)/)
  app.dialog().onCancel()
  assert.equal(app.dialog().open, false)
  assert.equal(app.requests.filter((request) => request.method === "DELETE").length, 0)
  app.deleteButton().props.onClick()
  app.dialog().onConfirm()
  assert.equal(app.dialog().busy, true)
  app.dialog().onCancel()
  assert.equal(app.dialog().open, true)
  await app.flush()
  assert.deepEqual(app.titles(), ["Hindi Bhagavatam", "English Holy Name"])
  assert.equal(app.dialog().open, false)
  assert.match(app.messages[0], /2 associated lectures deleted/)
})

test("failed deletes preserve the row and confirmation for retry", async () => {
  const app = await setup({ failMutation: true })
  app.deleteButton().props.onClick()
  app.dialog().onConfirm()
  await app.flush()
  assert.equal(app.titles().length, 3)
  assert.equal(app.dialog().open, true)
  assert.equal(app.dialog().busy, false)
  assert.equal(app.messages[0], "Request failed")
})

test("category edits show server results and remain unchanged on failure", async () => {
  for (const failMutation of [false, true]) {
    const app = await setup({ failMutation })
    app.select(4, "Holy Name")
    await app.flush()
    app.select(2, "Holy Name")
    assert.deepEqual(app.titles(), failMutation ? [] : ["English Bhagavatam"])
    assert.equal(app.messages[0], failMutation ? "Request failed" : "Playlist tags updated.")
  }
})

test("renaming saves the trimmed name for that row only; blank or unchanged names send no request", async () => {
  const app = await setup()
  const patches = () => app.requests.filter((request) => request.method === "PATCH")
  const field = () => app.nodes().find((node) => node.type === "input" && node.props["aria-label"]?.startsWith("New name for"))
  const submit = () => app.nodes().find((node) => node.type === "form").props.onSubmit({ preventDefault() {} })

  app.button("Rename playlist English Bhagavatam").props.onClick()
  assert.equal(field().props.value, "English Bhagavatam")
  field().props.onChange({ target: { value: "   " } })
  submit()
  await app.flush()
  assert.equal(patches().length, 0)
  assert.equal(app.messages[0], "Playlist name cannot be empty.")

  field().props.onChange({ target: { value: "English Bhagavatam" } })
  submit()
  await app.flush()
  assert.equal(patches().length, 0)
  assert.equal(field(), undefined)

  app.button("Rename playlist English Bhagavatam").props.onClick()
  field().props.onChange({ target: { value: "  Bhagavatam in English  " } })
  submit()
  await app.flush()
  assert.deepEqual(JSON.parse(patches()[0].body), { id: "one", title: "Bhagavatam in English" })
  assert.ok(app.nodes().some((node) => node.type === "span" && node.props.children === "Bhagavatam in English"))
  assert.deepEqual(app.titles(), ["Hindi Bhagavatam", "English Holy Name"])
  assert.equal(app.messages.at(-1), "Playlist renamed.")
  assert.equal(field(), undefined)
})

test("load failures are shown as errors instead of an empty playlist list", async () => {
  const app = await setup({ failLoad: true })
  const alert = app.nodes().find((node) => node.props.role === "alert")
  assert.equal(alert.props.children, "Connection lost")
})

test("playlists expand independently, pass exact playlist identity, and update lecture counts", async () => {
  const app = await setup()
  const toggle = () => app.nodes().find((node) => node.type === "button" && node.props["aria-controls"] === "playlist-lectures-one")
  assert.equal(toggle().props["aria-expanded"], false)
  assert.equal(app.panel(), undefined)
  toggle().props.onClick()
  assert.equal(toggle().props["aria-expanded"], true)
  assert.equal(app.panel().props.playlist.id, "one")
  app.panel().props.onCountChange("one", 42)
  assert.equal(app.panel().props.playlist._count.lectures, 42)
  toggle().props.onClick()
  assert.equal(app.panel(), undefined)
})

test("thumbnail filters include uploads and image URLs, combine with other filters, and clear", async () => {
  const app = await setup()
  app.select(3, "with")
  assert.deepEqual(app.titles(), ["English Bhagavatam", "English Holy Name"])
  app.search("Bhagavatam")
  app.select(0, "English")
  app.select(1, "VIDEO")
  app.select(2, "Bhagavatam")
  assert.deepEqual(app.titles(), ["English Bhagavatam"])
  app.select(3, "without")
  assert.deepEqual(app.titles(), [])
  app.nodes().find((node) => node.type === "button" && node.props.children === "Clear filters").props.onClick()
  assert.equal(app.titles().length, 3)
  app.select(3, "without")
  assert.deepEqual(app.titles(), ["Hindi Bhagavatam"])
  app.nodes().find((node) => node.type === "button" && node.props.children === "Clear filters").props.onClick()
  assert.equal(app.titles().length, 3)
})

test("thumbnail status and filtered rows update immediately when a cover is saved or removed", async () => {
  const app = await setup()
  assert.equal(app.thumbnailButton("one").props.title, "Custom thumbnail is set")
  assert.equal(app.thumbnailButton("two").props.title, "No custom thumbnail")
  app.select(3, "with")
  app.thumbnailButton("one").props.onClick()
  app.coverEditor().onSaved({ ...playlists[0], coverUrl: "" })
  assert.deepEqual(app.titles(), ["English Holy Name"])
  app.select(3, "without")
  assert.deepEqual(app.titles(), ["English Bhagavatam", "Hindi Bhagavatam"])
  assert.equal(app.thumbnailButton("one").props.title, "No custom thumbnail")
  app.thumbnailButton("two").props.onClick()
  app.coverEditor().onSaved({ ...playlists[1], coverUrl: "/api/playlist-covers/hindi/new-cover.webp" })
  assert.deepEqual(app.titles(), ["English Bhagavatam"])
  app.select(3, "with")
  assert.deepEqual(app.titles(), ["Hindi Bhagavatam", "English Holy Name"])
  assert.equal(app.thumbnailButton("two").props.title, "Custom thumbnail is set")
})

test("both upload controls open the picker, including when switching from an image URL", async () => {
  const app = await setup({ editCover: true })
  app.button("Upload image").props.onClick()
  assert.equal(app.pickerClicks(), 1)
  app.button("Choose playlist thumbnail image").props.onClick()
  assert.equal(app.pickerClicks(), 2)
  app.button("Image URL").props.onClick()
  assert.equal(app.dropZone(), undefined)
  app.button("Upload image").props.onClick()
  assert.equal(app.pickerClicks(), 3)
  assert.equal(app.button("Upload image").props["aria-pressed"], true)

  const file = new File(["png"], "cover.png", { type: "image/png" })
  const target = { files: [file], value: "cover.png" }
  app.fileInput().props.onChange({ target })
  await app.flush()
  assert.equal(target.value, "")
  assert.equal(app.previews[0], file)
  app.fileInput().props.onChange({ target: { files: [], value: "" } })
  assert.equal(app.button("Save thumbnail").props.disabled, false)
  assert.equal(app.previews.length, 1)
})

test("dropping an image previews it and saves it through the existing upload endpoint", async () => {
  const app = await setup({ editCover: true })
  const transfer = { files: [new File(["png"], "dropped.png", { type: "image/png" })] }
  let prevented = false
  let stopped = false
  app.dropZone().props.onDragOver({ preventDefault() {}, dataTransfer: transfer })
  assert.equal(transfer.dropEffect, "copy")
  assert.ok(app.nodes().some((node) => node.props.children === "Drop your image here"))
  app.dropZone().props.onDrop({
    preventDefault() { prevented = true },
    stopPropagation() { stopped = true },
    dataTransfer: transfer,
  })
  await app.flush()
  assert.equal(prevented, true)
  assert.equal(stopped, true)
  assert.equal(app.previews[0], transfer.files[0])
  app.button("Save thumbnail").props.onClick()
  await app.flush()
  const upload = app.requests.find((request) => request.url === "/api/admin/playlists/cover")
  assert.equal(upload.method, "POST")
  assert.equal(upload.body.get("id"), "one")
  assert.equal(upload.body.get("image").name, "dropped.png")
  assert.equal(await upload.body.get("image").text(), "png")
  assert.ok(app.messages.includes("Playlist thumbnail updated."))
})

test("drops reject multiple files and invalid formats, and picker selections enforce the size limit", async () => {
  const app = await setup({ editCover: true })
  const file = new File(["png"], "cover.png", { type: "image/png" })
  const drop = (files) => app.dropZone().props.onDrop({ preventDefault() {}, stopPropagation() {}, dataTransfer: { files } })
  drop([file, file])
  assert.equal(app.nodes().find((node) => node.props.role === "alert").props.children, "Drop one image at a time.")
  drop([new File(["text"], "notes.txt", { type: "text/plain" })])
  assert.equal(app.nodes().find((node) => node.props.role === "alert").props.children, "Choose a JPEG, PNG, or WebP image.")
  app.fileInput().props.onChange({ target: { files: [new File([new Uint8Array(10 * 1024 * 1024 + 1)], "large.png", { type: "image/png" })], value: "" } })
  assert.equal(app.nodes().find((node) => node.props.role === "alert").props.children, "Choose an image no larger than 10 MB.")
  assert.equal(app.button("Save thumbnail").props.disabled, true)
  assert.equal(app.previews.length, 0)
})

test("dropped images are compressed and further selection is blocked during compression and upload", async () => {
  const app = await setup({ editCover: true })
  const drop = (file) => app.dropZone().props.onDrop({ preventDefault() {}, stopPropagation() {}, dataTransfer: { files: [file] } })
  const other = new File(["other"], "other.png", { type: "image/png" })
  drop(new File([new Uint8Array(901 * 1024)], "large.png", { type: "image/png" }))
  assert.equal(app.button("Optimizing...").props.disabled, true)
  const transfer = {}
  app.dropZone().props.onDragOver({ preventDefault() {}, dataTransfer: transfer })
  assert.equal(transfer.dropEffect, "none")
  app.button("Upload image").props.onClick()
  drop(other)
  await app.flush()
  assert.equal(app.pickerClicks(), 0)
  assert.equal(app.previews.length, 1)
  assert.equal(app.previews[0].name, "large.webp")
  assert.equal(app.previews[0].type, "image/webp")
  assert.ok(app.previews[0].size <= 900 * 1024)
  app.button("Save thumbnail").props.onClick()
  drop(other)
  app.button("Upload image").props.onClick()
  await app.flush()
  assert.equal(app.previews.length, 1)
  assert.equal(app.pickerClicks(), 0)
})
