import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const api = {};
const source = fs.readFileSync("src/lib/shirt-sizes.ts", "utf8");
vm.runInNewContext(ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports: api });

for (const [size, chestWidth, shirtLength, sleeveLength] of [
  ["S", 48, 65, 18],
  ["M", 50, 67, 19],
  ["L", 52, 70, 20],
  ["XL", 55, 72, 21],
  ["XXL", 58, 74, 22],
]) {
  test(`Unisex ${size} ranges and defaults`, () => {
    const preset = api.unisexSizes.find((item) => item.size === size);
    for (const [field, low] of Object.entries({ chestWidth, shirtLength, sleeveLength })) {
      const { min, max } = api.unisexRange(` ${size.toLowerCase()} `, field);
      assert.deepEqual([min, preset[field], max], [low, low + 1, low + 2]);
    }
  });
}

test("Custom sizes and disabled presets retain API limits", () => {
  for (const size of ["XS", "3XL", ""]) {
    assert.deepEqual({ ...api.unisexRange(size, "chestWidth") }, { min: 1, max: 200 });
  }
});
