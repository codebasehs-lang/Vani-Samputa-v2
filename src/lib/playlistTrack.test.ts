import assert from "node:assert/strict"
import { test } from "node:test"
import { lectureToPlaylistTrack } from "./playlistTrack"

test("audio playlist tracks retain both playlist and lecture artwork", () => {
  const lecture = { id: "1", title: "Lecture", url: "source", mediaType: "AUDIO" as const, duration: null, thumbnail: "/lecture.jpg" }
  const track = lectureToPlaylistTrack(lecture, "playlist", "/cover.jpg")
  assert.equal(track.url, "/api/audio/1")
  assert.equal(track.thumbnail, "/lecture.jpg")
  assert.equal(track.playlistCoverUrl, "/cover.jpg")
  assert.equal(lectureToPlaylistTrack(lecture, "playlist", null).playlistCoverUrl, undefined)
  assert.equal(lectureToPlaylistTrack({ ...lecture, mediaType: "VIDEO" }, "playlist", "/cover.jpg").playlistCoverUrl, undefined)
})
