import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import vm from "node:vm"
import ts from "typescript"
import * as jsxRuntime from "react/jsx-runtime"

function createToggle(storedTheme) {
  const storage = new Map(storedTheme ? [["vs-theme", storedTheme]] : [])
  const attributes = new Map()
  const modules = {
    react: {
      useSyncExternalStore(subscribe, getSnapshot) {
        subscribe(() => {})
        return getSnapshot()
      },
    },
    "react/jsx-runtime": jsxRuntime,
    "lucide-react": { Moon: () => null, Sun: () => null },
  }
  const exports = {}
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL("./ThemeToggle.tsx", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, {
    exports,
    require: (name) => {
      assert.ok(Object.hasOwn(modules, name), `Unexpected import: ${name}`)
      return modules[name]
    },
    window: { matchMedia: () => ({ matches: true }) },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
    document: { documentElement: { setAttribute: (key, value) => attributes.set(key, value) } },
  })
  return { render: () => exports.ThemeToggle({}), storage, attributes }
}

test("defaults to light even when the device prefers dark", () => {
  const { render, attributes } = createToggle()
  assert.equal(render().props["aria-label"], "Switch to dark mode")
  assert.equal(attributes.get("data-theme"), "light")
})

test("retains a saved dark preference and can switch back to light", () => {
  const { render, attributes, storage } = createToggle("dark")
  const button = render()
  assert.equal(attributes.get("data-theme"), "dark")
  assert.equal(button.props["aria-label"], "Switch to light mode")
  button.props.onClick()
  assert.equal(attributes.get("data-theme"), "light")
  assert.equal(storage.get("vs-theme"), "light")
})
