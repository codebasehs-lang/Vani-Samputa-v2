import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import vm from "node:vm"
import ts from "typescript"

function load(path, modules) {
  const exports = {}
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  vm.runInNewContext(code, {
    exports,
    URLSearchParams,
    require(name) {
      assert.ok(Object.hasOwn(modules, name), `Unexpected import: ${name}`)
      return modules[name]
    },
  })
  return exports
}

function setup({ email = "listener@example.com", lectureExists = true, recent = 0 } = {}) {
  const created = []
  const route = load("./route.ts", {
    "next/server": { NextResponse: Response },
    "@/auth": { auth: async () => (email ? { user: { email } } : null) },
    "@/lib/lectureFeedback": load("../../../lib/lectureFeedback.ts", {}),
    "@/lib/prisma": {
      prisma: {
        user: { findUnique: async () => ({ id: "user-1" }) },
        lecture: { findUnique: async () => (lectureExists ? { id: "lecture-1" } : null) },
        lectureFeedback: {
          count: async () => recent,
          create: async (args) => { created.push(args.data); return { id: "fb-1" } },
        },
      },
    },
  })
  const post = (body) => route.POST({ json: async () => body })
  return { created, post }
}

const valid = { lectureId: "lecture-1", category: "details", message: "  The place should be Vrindavan.  ", positionS: 125.7 }

test("signed-in listeners can send feedback with a trimmed message and whole-second position", async () => {
  const { created, post } = setup()
  const response = await post(valid)
  assert.equal(response.status, 201)
  assert.deepEqual(JSON.parse(JSON.stringify(created)), [{
    lectureId: "lecture-1", category: "details", message: "The place should be Vrindavan.", positionS: 125, userId: "user-1",
  }])
})

test("feedback requires sign-in", async () => {
  const { created, post } = setup({ email: null })
  assert.equal((await post(valid)).status, 401)
  assert.equal(created.length, 0)
})

test("feedback rejects unknown categories, too-short messages, and missing lectures", async () => {
  assert.equal((await setup().post({ ...valid, category: "spam" })).status, 400)
  assert.equal((await setup().post({ ...valid, message: "bad" })).status, 400)
  assert.equal((await setup({ lectureExists: false }).post(valid)).status, 404)
})

test("feedback is rate limited per listener", async () => {
  const { created, post } = setup({ recent: 10 })
  assert.equal((await post(valid)).status, 429)
  assert.equal(created.length, 0)
})
