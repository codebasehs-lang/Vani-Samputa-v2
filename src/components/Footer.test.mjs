import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import vm from "node:vm"
import { renderToStaticMarkup } from "react-dom/server"
import * as jsxRuntime from "react/jsx-runtime"
import ts from "typescript"

function renderFooter(pathname) {
  const modules = {
    "@/components/BrandLogo": { BrandLogo: () => jsxRuntime.jsx("span", {}) },
    "next/navigation": { usePathname: () => pathname },
    "lucide-react": { Headphones: (props) => jsxRuntime.jsx("svg", props) },
    "react/jsx-runtime": jsxRuntime,
  }
  const exports = {}
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL("./Footer.tsx", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, {
    exports,
    require: (name) => {
      assert.ok(Object.hasOwn(modules, name), `Unexpected import: ${name}`)
      return modules[name]
    },
  })
  return renderToStaticMarkup(exports.Footer())
}

test("public pages show all six accessible direct channel links with safe new tabs", () => {
  for (const pathname of ["/", "/audio", "/about", "/profile"]) {
    const html = renderFooter(pathname)
    const anchors = [...html.matchAll(/<a\b[^>]*>/g)].map(([anchor]) => anchor)
    assert.equal(anchors.length, 6)
    for (const anchor of anchors) {
      assert.match(anchor, /href="https:\/\//)
      assert.match(anchor, /target="_blank"/)
      assert.match(anchor, /rel="noopener noreferrer"/)
      assert.match(anchor, /aria-label="[^"]+ \(opens in a new tab\)"/)
      assert.match(anchor, /title="[^"]+"/)
      assert.doesNotMatch(anchor, /youtube\.com\/redirect/)
    }
    assert.equal((html.match(/<svg\b/g) ?? []).length, 6)
    const telegram = anchors.find(anchor => anchor.includes('aria-label="Telegram:'))
    assert.ok(telegram)
    assert.match(telegram, /href="https:\/\/t\.me\/HHHALADHARASWAMIAUDIOLECTURE"/)
    assert.match(html, /www\.facebook\.com\/iskconpattamundai/)
    assert.match(html, /audio\.iskcondesiretree\.com\/index\.php\?q=f&amp;f=%2F02_-_ISKCON_Swamis/)
    assert.match(html, /aria-label="Social media and lecture channels"/)
  }
})

test("the footer stays out of the admin workspace", () => {
  for (const pathname of ["/admin", "/admin/playlists"]) {
    assert.equal(renderFooter(pathname), "")
  }
})
