import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const ts = createRequire(import.meta.url)("typescript");
const source = fs.readFileSync("src/lib/shirt-size-options.ts", "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
const api = {};
new Function("exports", outputText)(api);

test("size tự nhập đứng sau các size có sẵn", () => {
  assert.deepEqual(api.addShirtSize(["S", "M"], "  XM ").sizes, ["S", "M", "XM"]);
  assert.deepEqual(api.addShirtSize(["M"], "xxxl").sizes, ["M", "XXXL"]);
  assert.deepEqual(api.addShirtSize(["M"], "Trẻ em M").sizes, ["M", "Trẻ em M"]);
  assert.deepEqual(api.sortShirtSizes(["XM", "XXL", "XXS"]), ["XXS", "XXL", "XM"]);
});

test("gõ tên size có sẵn thì bật size đó", () => {
  assert.deepEqual(api.addShirtSize(["M"], "xxs").sizes, ["XXS", "M"]);
});

test("từ chối size trống, trùng, quá dài hoặc quá nhiều", () => {
  for (const [sizes, input] of [[["M"], " "], [["XM"], "xm"], [[], "x".repeat(21)],
    [Array.from({ length: 20 }, (_, i) => `K${i}`), "XM"]]) {
    const result = api.addShirtSize(sizes, input);
    assert.ok(result.error);
    assert.equal(result.sizes, sizes);
  }
});
