import assert from "node:assert/strict"
import { after, afterEach, before, beforeEach, mock, test } from "node:test"
import type { Track } from "./playerStore"

const audio: Track = { id: "audio", title: "Audio", url: "audio.mp3", mediaType: "AUDIO", duration: 600 }
const video: Track = { id: "video", title: "Video", url: "video-id", mediaType: "VIDEO", duration: 1200 }
const localSaved = new Map<string, string>()
const sessionSaved = new Map<string, string>()
let usePlayerStore: typeof import("./playerStore").usePlayerStore
let initialState: ReturnType<typeof usePlayerStore.getInitialState>

before(async () => {
  sessionSaved.set("vs-player", JSON.stringify({
    state: { currentTrack: video, history: [video], positionS: 321 },
    version: 0,
  }))
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (name: string) => localSaved.get(name) ?? null,
      setItem: (name: string, value: string) => { localSaved.set(name, value) },
      removeItem: (name: string) => { localSaved.delete(name) },
    },
  })
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (name: string) => sessionSaved.get(name) ?? null,
      setItem: (name: string, value: string) => { sessionSaved.set(name, value) },
      removeItem: (name: string) => { sessionSaved.delete(name) },
    },
  })
  ;({ usePlayerStore } = await import("./playerStore"))
  assert.equal(JSON.parse(localSaved.get("vs-player")!).state.positionS, 321)
  assert.equal(sessionSaved.has("vs-player"), false, "legacy session history is migrated to local storage")
  initialState = usePlayerStore.getInitialState()
})

after(() => {
  Reflect.deleteProperty(globalThis, "localStorage")
  Reflect.deleteProperty(globalThis, "sessionStorage")
})

beforeEach(() => {
  usePlayerStore.setState(initialState, true)
  localSaved.clear()
  sessionSaved.clear()
})

afterEach(() => mock.restoreAll())

test("recent audio and video resume independently at their last positions", () => {
  const store = usePlayerStore.getState()
  store.play(audio)
  store.setPosition(123.5)
  store.play(video)
  store.setPosition(456.75)
  store.play(audio, usePlayerStore.getState().trackProgress[audio.id].positionS)
  assert.equal(usePlayerStore.getState().positionS, 123.5)
  assert.equal(usePlayerStore.getState().duration, 600)
  store.play(video, usePlayerStore.getState().trackProgress[video.id].positionS)
  assert.equal(usePlayerStore.getState().positionS, 456.75)
  assert.equal(usePlayerStore.getState().duration, 1200)
  assert.deepEqual(usePlayerStore.getState().history.map((track) => track.id), ["video", "audio"])
})

test("seeking and stopping retain the last checkpoint", () => {
  const store = usePlayerStore.getState()
  store.play(audio)
  store.seek(250)
  store.pause()
  store.stop()
  assert.deepEqual(usePlayerStore.getState().trackProgress.audio, { positionS: 250, duration: 600 })
  store.play(audio, usePlayerStore.getState().trackProgress.audio.positionS)
  assert.equal(usePlayerStore.getState().positionS, 250)
  assert.equal(usePlayerStore.getState().requestedPositionS, null)
})

test("outgoing player teardown updates only the outgoing track", () => {
  const store = usePlayerStore.getState()
  store.play(video)
  store.setPosition(45)
  store.play(audio, 120)
  store.setPosition(46, video.id)
  store.setDuration(1400, video.id)
  assert.equal(usePlayerStore.getState().positionS, 120)
  assert.equal(usePlayerStore.getState().duration, 600)
  assert.deepEqual(usePlayerStore.getState().trackProgress.video, { positionS: 46, duration: 1400 })
})

test("queue playback is added to history and clears stale seeks", () => {
  const store = usePlayerStore.getState()
  store.play(audio)
  store.seek(100)
  store.addToQueue(video)
  store.playNext()
  store.setPosition(90)
  assert.equal(usePlayerStore.getState().requestedPositionS, null)
  assert.equal(usePlayerStore.getState().currentTrack?.id, video.id)
  assert.deepEqual(usePlayerStore.getState().history.map((track) => track.id), ["video", "audio"])
  assert.equal(usePlayerStore.getState().trackProgress.audio.positionS, 100)
  assert.equal(usePlayerStore.getState().trackProgress.video.positionS, 90)
})

test("playlist cover changes update current, queued and saved audio tracks only", async () => {
  const tracks: Track[] = [
    { ...audio, playlistId: "playlist", playlistCoverUrl: "/old.jpg" },
    { ...audio, id: "second", playlistId: "playlist", playlistCoverUrl: "/old.jpg" },
    { ...video, playlistId: "playlist" },
    { ...audio, id: "other", playlistId: "other", playlistCoverUrl: "/other.jpg" },
  ]
  const store = usePlayerStore.getState()
  store.playPlaylist(tracks, audio.id)
  store.setPlaylistCover("playlist", "/new.jpg")
  let state = usePlayerStore.getState()
  assert.equal(state.currentTrack?.playlistCoverUrl, "/new.jpg")
  assert.equal(state.history[0].playlistCoverUrl, "/new.jpg")
  assert.equal(state.queue[0].playlistCoverUrl, "/new.jpg")
  assert.equal(state.queue[1].playlistCoverUrl, undefined)
  assert.equal(state.queue[2].playlistCoverUrl, "/other.jpg")
  await usePlayerStore.persist.rehydrate()
  state = usePlayerStore.getState()
  assert.equal(state.currentTrack?.playlistCoverUrl, "/new.jpg")
  state.setPlaylistCover("playlist", null)
  assert.equal(usePlayerStore.getState().currentTrack?.playlistCoverUrl, undefined)
  assert.equal(usePlayerStore.getState().queue[0].playlistCoverUrl, undefined)
})

for (const mediaType of ["AUDIO", "VIDEO"] as const) {
  test(`${mediaType} playlist completion advances in order and stops at the last lecture`, () => {
    const tracks = [1, 2, 3].map((index): Track => ({
      id: `${mediaType}-${index}`,
      title: `Lecture ${index}`,
      url: `${mediaType}-${index}`,
      mediaType,
      playlistId: "playlist",
      duration: 600,
    }))
    const store = usePlayerStore.getState()
    store.playPlaylist(tracks, tracks[0].id)
    assert.deepEqual(usePlayerStore.getState().queue, tracks.slice(1))
    assert.deepEqual(usePlayerStore.getState().playlistTracks, tracks)
    store.finishTrack(tracks[0].id)
    assert.equal(usePlayerStore.getState().currentTrack?.id, tracks[1].id)
    assert.equal(usePlayerStore.getState().positionS, 0)
    assert.equal(usePlayerStore.getState().isPlaying, true)
    assert.equal(usePlayerStore.getState().trackProgress[tracks[0].id].positionS, 600)
    if (mediaType === "VIDEO") {
      assert.equal(usePlayerStore.getState().videoProgressMap[tracks[0].id], 100)
    }
    store.finishTrack(tracks[1].id)
    assert.equal(usePlayerStore.getState().currentTrack?.id, tracks[2].id)
    store.finishTrack(tracks[2].id)
    assert.equal(usePlayerStore.getState().currentTrack?.id, tracks[2].id)
    assert.equal(usePlayerStore.getState().isPlaying, false)
    assert.deepEqual(usePlayerStore.getState().queue, [])
    assert.deepEqual(usePlayerStore.getState().playlistTracks, tracks, "the full playlist remains visible after completion")
  })
}

test("selecting a middle lecture replaces stale queue entries with the remaining playlist", () => {
  const tracks: Track[] = [audio, { ...audio, id: "second" }, { ...audio, id: "third" }]
  const store = usePlayerStore.getState()
  store.addToQueue(video)
  store.playPlaylist(tracks, "second", 42)
  assert.deepEqual(usePlayerStore.getState().queue.map((track) => track.id), ["third"])
  assert.equal(usePlayerStore.getState().positionS, 42)
  assert.deepEqual(usePlayerStore.getState().playlistTracks, tracks)
  store.finishTrack("second")
  assert.equal(usePlayerStore.getState().currentTrack?.id, "third")
})

test("playing a lecture on its own drops the queue left over from another playlist", () => {
  const store = usePlayerStore.getState()
  store.playPlaylist([audio, { ...audio, id: "second" }, { ...audio, id: "third" }], audio.id)
  assert.deepEqual(usePlayerStore.getState().queue.map((track) => track.id), ["second", "third"])
  store.playSingle(video, 30)
  assert.deepEqual(usePlayerStore.getState().queue, [])
  assert.deepEqual(usePlayerStore.getState().playlistTracks, [])
  assert.equal(usePlayerStore.getState().currentTrack?.id, video.id)
  assert.equal(usePlayerStore.getState().positionS, 30)
  store.finishTrack(video.id)
  assert.equal(usePlayerStore.getState().currentTrack?.id, video.id)
  assert.equal(usePlayerStore.getState().isPlaying, false)
})

test("Play all replaces the queue without duplicates and restarts the current lecture", () => {
  const store = usePlayerStore.getState()
  store.playPlaylist([audio, video], audio.id)
  store.setPosition(100)
  store.playPlaylist([audio, video], audio.id)
  assert.deepEqual(usePlayerStore.getState().queue, [video])
  assert.deepEqual(usePlayerStore.getState().playlistTracks, [audio, video])
  assert.equal(usePlayerStore.getState().positionS, 0)
  assert.equal(usePlayerStore.getState().requestedPositionS, 0)
})

test("automatic next starts at zero even when that lecture has saved progress", () => {
  const store = usePlayerStore.getState()
  store.play(video)
  store.setPosition(500)
  store.playPlaylist([audio, video], audio.id)
  store.finishTrack(audio.id)
  assert.equal(usePlayerStore.getState().positionS, 0)
  assert.equal(usePlayerStore.getState().trackProgress.video.positionS, 0)
})

test("duplicate completion from the outgoing player cannot skip the next lecture", () => {
  const third: Track = { ...audio, id: "third" }
  const store = usePlayerStore.getState()
  store.playPlaylist([audio, video, third], audio.id)
  store.finishTrack(audio.id)
  store.finishTrack(audio.id)
  assert.equal(usePlayerStore.getState().currentTrack?.id, video.id)
  assert.deepEqual(usePlayerStore.getState().queue, [third])
})

test("playlist queue persists while restored playback remains paused", async () => {
  const store = usePlayerStore.getState()
  store.playPlaylist([audio, video], audio.id)
  const persisted = localSaved.get("vs-player")!
  usePlayerStore.setState(initialState, true)
  localSaved.set("vs-player", persisted)
  await usePlayerStore.persist.rehydrate()
  assert.deepEqual(usePlayerStore.getState().queue, [video])
  assert.equal(usePlayerStore.getState().isPlaying, false)
  usePlayerStore.getState().resume()
  usePlayerStore.getState().finishTrack(audio.id)
  assert.equal(usePlayerStore.getState().currentTrack?.id, video.id)
  assert.equal(usePlayerStore.getState().isPlaying, true)
})

test("invalid playlist selection fails explicitly without changing playback", () => {
  const store = usePlayerStore.getState()
  store.play(audio)
  assert.throws(() => store.playPlaylist([audio], "missing"), /not in the playlist/)
  assert.equal(usePlayerStore.getState().currentTrack?.id, audio.id)
})

for (const mediaType of ["AUDIO", "VIDEO"] as const) {
  test(`recent ${mediaType} playback loads the full playlist while preserving resume position`, async () => {
    const tracks = [1, 2, 3].map((index): Track => ({
      ...audio, id: `${mediaType}-${index}`, mediaType, playlistId: "recent-playlist",
    }))
    mock.method(globalThis, "fetch", async (url: Parameters<typeof fetch>[0]) => {
      assert.equal(url, "/api/playlists/recent-playlist/tracks")
      return Response.json(tracks)
    })
    const store = usePlayerStore.getState()
    store.playPlaylist([audio, video], audio.id)
    store.playSingle(tracks[1], 120)
    assert.deepEqual(usePlayerStore.getState().queue, [], "old playlist is cleared immediately")
    await new Promise((resolve) => setImmediate(resolve))
    assert.deepEqual(usePlayerStore.getState().playlistTracks, tracks)
    assert.deepEqual(usePlayerStore.getState().queue, [tracks[2]])
    assert.equal(usePlayerStore.getState().positionS, 120)
    store.finishTrack(tracks[1].id)
    assert.equal(usePlayerStore.getState().currentTrack?.id, tracks[2].id)
    assert.deepEqual(usePlayerStore.getState().playlistTracks, tracks)
    store.finishTrack(tracks[2].id)
    assert.equal(usePlayerStore.getState().isPlaying, false)
  })
}

test("Continue Listening and opening a restored player load legacy playlist context without restarting playback", async () => {
  const tracks: Track[] = [1, 2, 3].map((index) => ({ ...audio, id: `saved-${index}`, playlistId: "saved" }))
  const fetchMock = mock.method(globalThis, "fetch", async () => Response.json(tracks))
  for (const action of ["resume", "openFullScreen"] as const) {
    usePlayerStore.setState({ currentTrack: tracks[1], playlistTracks: [], queue: [], positionS: 234, isPlaying: false })
    usePlayerStore.getState()[action]()
    await new Promise((resolve) => setImmediate(resolve))
    assert.deepEqual(usePlayerStore.getState().playlistTracks, tracks)
    assert.deepEqual(usePlayerStore.getState().queue, [tracks[2]])
    assert.equal(usePlayerStore.getState().positionS, 234)
    assert.equal(usePlayerStore.getState().isPlaying, action === "resume")
  }
  assert.equal(fetchMock.mock.callCount(), 2)
})

test("late playlist responses cannot replace a newer playlist or a standalone lecture", async () => {
  const pending: Array<(response: Response) => void> = []
  mock.method(globalThis, "fetch", () => new Promise<Response>((resolve) => pending.push(resolve)))
  const first: Track = { ...audio, playlistId: "first" }
  const second: Track = { ...video, playlistId: "second" }
  const store = usePlayerStore.getState()
  store.playSingle(first)
  store.playSingle(second)
  pending[1](Response.json([second]))
  await new Promise((resolve) => setImmediate(resolve))
  pending[0](Response.json([first]))
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(usePlayerStore.getState().playlistTracks, [second])
  store.playSingle(first)
  store.playSingle(audio)
  pending[2](Response.json([first]))
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(usePlayerStore.getState().playlistTracks, [])
  assert.deepEqual(usePlayerStore.getState().queue, [])
  assert.equal(usePlayerStore.getState().currentTrack?.id, audio.id)
})

test("playlist failures are explicit and retryable without interrupting playback", async () => {
  const track: Track = { ...audio, playlistId: "failed" }
  let fail = true
  mock.method(console, "error", () => {})
  mock.method(globalThis, "fetch", async () => fail
    ? Response.json({ error: "Unavailable" }, { status: 500 })
    : Response.json([track]))
  const store = usePlayerStore.getState()
  store.playSingle(track, 50)
  await new Promise((resolve) => setImmediate(resolve))
  assert.match(usePlayerStore.getState().playlistError!, /Could not load/)
  assert.equal(usePlayerStore.getState().playlistLoading, false)
  assert.equal(usePlayerStore.getState().isPlaying, true)
  fail = false
  await store.loadPlaylist()
  assert.deepEqual(usePlayerStore.getState().playlistTracks, [track])
  assert.equal(usePlayerStore.getState().playlistError, null)
  assert.equal(usePlayerStore.getState().positionS, 50)
})

test("history and per-track progress survive storage rehydration", async () => {
  const store = usePlayerStore.getState()
  store.play(audio)
  store.setPosition(234)
  store.setDuration(650)
  const persisted = localSaved.get("vs-player")!
  usePlayerStore.setState(initialState, true)
  localSaved.set("vs-player", persisted)
  await usePlayerStore.persist.rehydrate()
  assert.equal(usePlayerStore.getState().history[0].id, audio.id)
  assert.deepEqual(usePlayerStore.getState().trackProgress.audio, { positionS: 234, duration: 650 })
})

test("legacy history without checkpoints remains playable from zero", async () => {
  localSaved.set("vs-player", JSON.stringify({ state: { history: [audio], currentTrack: null, positionS: 0 }, version: 0 }))
  await usePlayerStore.persist.rehydrate()
  const store = usePlayerStore.getState()
  store.play(store.history[0], store.trackProgress.audio?.positionS ?? 0)
  assert.equal(usePlayerStore.getState().positionS, 0)
})

test("ordinary play still starts at zero rather than implicitly resuming", () => {
  const store = usePlayerStore.getState()
  store.play(audio)
  store.setPosition(100)
  store.play(video)
  store.play(audio)
  assert.equal(usePlayerStore.getState().positionS, 0)
})

test("newly available duration metadata is used for older checkpoints", () => {
  const store = usePlayerStore.getState()
  store.play({ ...audio, duration: undefined })
  store.setPosition(100)
  store.play(video)
  store.play(audio, usePlayerStore.getState().trackProgress.audio.positionS)
  assert.equal(usePlayerStore.getState().positionS, 100)
  assert.equal(usePlayerStore.getState().duration, 600)
})

test("resuming video activates isVideoMini", () => {
  const store = usePlayerStore.getState()
  store.play(video)
  store.pause()
  usePlayerStore.setState({ isVideoMini: false })
  assert.equal(usePlayerStore.getState().isVideoMini, false)
  usePlayerStore.getState().resume()
  assert.equal(usePlayerStore.getState().isPlaying, true)
  assert.equal(usePlayerStore.getState().isVideoMini, true)
})

test("video progress and map survive storage rehydration", async () => {
  const store = usePlayerStore.getState()
  store.play(video)
  store.setPosition(300)
  store.setVideoProgress(video.id, 25)
  const persisted = localSaved.get("vs-player")!
  usePlayerStore.setState(initialState, true)
  localSaved.set("vs-player", persisted)
  await usePlayerStore.persist.rehydrate()
  assert.equal(usePlayerStore.getState().currentTrack?.id, video.id)
  assert.equal(usePlayerStore.getState().videoProgressMap[video.id], 25)
})

test("app restart without session storage restores video and recent history while paused", async () => {
  const store = usePlayerStore.getState()
  store.play(audio)
  store.setPosition(123)
  store.play(video)
  store.setPosition(456.75)
  store.setDuration(1400)
  store.setVideoProgress(video.id, 33)
  const persisted = localSaved.get("vs-player")!
  usePlayerStore.setState(initialState, true)
  sessionSaved.clear()
  localSaved.set("vs-player", persisted)
  await usePlayerStore.persist.rehydrate()

  const restored = usePlayerStore.getState()
  assert.equal(restored.currentTrack?.id, video.id)
  assert.equal(restored.positionS, 456.75)
  assert.equal(restored.trackProgress.video.duration, 1400)
  assert.equal(restored.trackProgress.audio.positionS, 123)
  assert.deepEqual(restored.history.map((track) => track.id), ["video", "audio"])
  assert.equal(restored.isPlaying, false)
  assert.equal(restored.isVideoMini, false)

  restored.resume()
  assert.equal(usePlayerStore.getState().isPlaying, true)
  assert.equal(usePlayerStore.getState().isVideoMini, true)
  assert.equal(usePlayerStore.getState().positionS, 456.75)
})
