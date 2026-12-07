import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import vm from "node:vm"
import ts from "typescript"
import React from "react"
import * as jsxRuntime from "react/jsx-runtime"

function harness({ tracks = [], error = null, loading = false } = {}) {
  const state = {
    currentTrack: tracks[1] ?? { id: "standalone", title: "Standalone", mediaType: "AUDIO" },
    playlistTracks: tracks,
    playlistError: error,
    playlistLoading: loading,
    queue: tracks.slice(2),
    trackProgress: {},
    isFullScreen: true,
    isPlaying: true,
    positionS: 0,
    volume: 1,
    resume() {},
    playPlaylist(playlist, id) { state.currentTrack = playlist.find((track) => track.id === id) },
  }
  const icons = ["ChevronDown", "GripVertical", "Headphones", "ListMusic", "Moon", "Pause", "Play", "PlayCircle",
    "RotateCcw", "RotateCw", "Share2", "SkipBack", "SkipForward", "Volume1", "Volume2", "VolumeX", "X"]
  let hook = 0
  const modules = {
    react: {
      useEffect() {},
      useRef: () => ({ current: null }),
      useState: (initial) => [hook++ === 0 ? true : typeof initial === "function" ? initial() : initial, () => {}],
    },
    "react/jsx-runtime": jsxRuntime,
    "framer-motion": { AnimatePresence: () => null, motion: { div: "div" } },
    "lucide-react": Object.fromEntries(icons.map((icon) => [icon, () => null])),
    "@/store/playerStore": { usePlayerStore: () => state },
    "@/components/LectureThumbnail": { LectureThumbnail: () => null },
    "@/components/player/NotebookOverlay": { NotebookOverlay: () => null },
    "@/components/ThemeToggle": { ThemeToggle: () => null },
    "next-auth/react": { useSession: () => ({ data: null, status: "unauthenticated" }) },
    "next/link": { default: () => null },
    "@dnd-kit/core": { useSensors() {}, useSensor() {} },
    "@dnd-kit/sortable": {},
    "@dnd-kit/utilities": {},
  }
  const exports = {}
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL("./FullScreenPlayer.tsx", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, {
    exports,
    require(name) {
      assert.ok(Object.hasOwn(modules, name), `Unexpected import: ${name}`)
      return modules[name]
    },
  })
  function descendants(element) {
    if (!element || typeof element !== "object") return []
    return [element, ...React.Children.toArray(element.props?.children).flatMap(descendants)]
  }
  return () => {
    hook = 0
    return descendants(exports.FullScreenPlayer())
  }
}

test("queue displays the entire playlist and moves the highlight when another lecture is selected", () => {
  const tracks = [1, 2, 3].map((id) => ({ id: String(id), title: `Lecture ${id}`, mediaType: "AUDIO" }))
  const render = harness({ tracks })
  let rows = render().filter((node) => node.props.className === "fsp-queue-item w-full text-left")
  assert.equal(rows.length, 3, "include earlier, current, and upcoming lectures")
  assert.deepEqual(rows.map((node) => node.props["aria-current"]), [undefined, "true", undefined])
  rows[0].props.onClick()
  rows = render().filter((node) => node.props.className === "fsp-queue-item w-full text-left")
  assert.deepEqual(rows.map((node) => node.props["aria-current"]), ["true", undefined, undefined])
  assert.equal(rows[0].props["data-active"], "true")
})

test("standalone playback shows an empty queue, while playlist loading and errors are not shown as empty", () => {
  const empty = (nodes) => nodes.some((node) => node.props.children === "Queue is empty")
  assert.equal(empty(harness()()), true)
  const loading = harness({ loading: true })()
  assert.equal(loading.some((node) => node.props.role === "status"), true)
  assert.equal(empty(loading), false)
  const failed = harness({ error: "Could not load playlist lectures." })()
  assert.equal(failed.some((node) => node.props.role === "alert"), true)
  assert.equal(failed.some((node) => node.props.children === "Retry"), true)
  assert.equal(empty(failed), false)
})
