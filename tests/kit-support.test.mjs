import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

const exports = {};
const code = ts.transpileModule(fs.readFileSync("src/components/runner/KitSupportStatus.tsx", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText;
const dependencies = {
  react: React, "react/jsx-runtime": jsxRuntime,
  "lucide-react": { Check: () => null, Loader2: () => null, PackageX: () => null },
  "@/api/events": {}, "@/lib/error": {},
  "@/components/ui/button": { Button: ({ children, ...props }) => React.createElement("button", props, children) },
  "./KitPhotoButton": ({ resolution }) => React.createElement("span", null, resolution ? "Ảnh trao bổ sung" : "Ảnh ban đầu"),
};
vm.runInNewContext(code, { exports, require: id => {
  if (!(id in dependencies)) throw new Error(`Unexpected dependency: ${id}`);
  return dependencies[id];
}});
const render = reg => renderToStaticMarkup(React.createElement(exports.default, { reg, onChanged() {} }));

test("no support panel before a runner report", () => assert.equal(render({ id: "r1" }), ""));
test("restricted group summaries do not invent a pending support status", () => {
  assert.equal(render({ id: "r1", kitNotReceivedReportedAtUtc: "2026-12-29T01:00:00Z", kitSupport: null }), "");
});
test("pending report guides the runner to the counter and offers refresh", () => {
  const html = render({ id: "r1", kitNotReceivedReportedAtUtc: "2026-12-29T01:00:00Z" });
  assert.match(html, /Chờ xử lý/);
  assert.match(html, /quầy phát kit/);
  assert.match(html, /Cập nhật trạng thái/);
});
test("resolved request shows the result and safely renders staff notes", () => {
  const html = render({ id: "r1", kitNotReceivedReportedAtUtc: "2026-12-29T01:00:00Z", kitSupport: {
    status: "resolved", outcome: "supplemented", resolutionNote: "Đã trao áo <script>unsafe</script>",
    resolvedAtUtc: "2026-12-29T02:00:00Z", hasResolutionPhoto: true,
  }});
  assert.match(html, /Đã xử lý/);
  assert.match(html, /Đã trao bổ sung/);
  assert.match(html, /Ảnh trao bổ sung/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>|Cập nhật trạng thái|Chờ xử lý/);
});
