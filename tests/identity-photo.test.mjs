import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as jsxRuntime from "react/jsx-runtime";
import * as zod from "zod";

function load(file, dependencies = {}, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, {
    exports,
    require(id) {
      if (id in dependencies) return dependencies[id];
      throw new Error(`Unexpected dependency: ${id}`);
    },
    ...globals,
  });
  return exports;
}
/** Đối tượng tạo trong vm có prototype khác, so sánh theo nội dung. */
const plain = (value) => JSON.parse(JSON.stringify(value));

const rules = load("src/lib/input-rules.ts");
const auth = load("src/dto/auth.dto.ts", { zod });
const photo = (globals) => load("src/lib/identity-photo.ts", { "@/dto/auth.dto": auth, "@/lib/input-rules": rules }, globals);
const completeness = load("src/lib/profile-completeness.ts", {}, { URL });
const { identityCheck, birthAndGender } = load("src/lib/identity-check.ts");

const card = { fullName: "NGUYỄN VĂN MẪU", idNumber: "012345678901", dateOfBirth: "2000-01-31", gender: 1 };

test("a readable CCCD fills empty fields and corrects different ones", () => {
  const { applyCardFields } = photo();
  const empty = { fullName: "", idNumber: "", dateOfBirth: "", gender: "" };
  assert.deepEqual(plain(applyCardFields(empty, card)), {
    values: { fullName: "NGUYỄN VĂN MẪU", idNumber: "012345678901", dateOfBirth: "2000-01-31", gender: "Male" },
    corrected: [],
  });
  const wrong = { fullName: "Mau", idNumber: "123456789", dateOfBirth: "2000-01-31", gender: "Female" };
  assert.deepEqual(plain(applyCardFields(wrong, card)), {
    values: { fullName: "NGUYỄN VĂN MẪU", idNumber: "012345678901", gender: "Male" },
    corrected: ["fullName", "idNumber", "gender"],
  });
});

test("a field that already matches keeps the runner's own spelling", () => {
  const { applyCardFields } = photo();
  const same = { fullName: " Nguyễn  Văn Mẫu".normalize("NFD"), idNumber: "012345678901", dateOfBirth: "2000-01-31", gender: "Male" };
  assert.deepEqual(plain(applyCardFields(same, card)), { values: {}, corrected: [] });
});

test("fields missing from the QR are left alone", () => {
  const { applyCardFields } = photo();
  const form = { fullName: "An", idNumber: "", dateOfBirth: "", gender: "Female" };
  assert.deepEqual(plain(applyCardFields(form, { idNumber: "012345678901", fullName: null, dateOfBirth: null, gender: 0 })), {
    values: { idNumber: "012345678901" }, corrected: [],
  });
});

test("the ID number must match the document in the photo, and CMND is refused", () => {
  const { identityNumberProblem } = photo();
  const ok = (number, type) => identityNumberProblem(number, type) === null;
  assert.ok(ok("012345678901", "cccd"));
  assert.ok(!ok("123456789", "cccd"));
  assert.ok(!ok("B1234567", "cccd"));
  assert.ok(ok("B1234567", "passport"));
  assert.ok(ok("123456789", "passport"));
  assert.ok(!ok("012345678901", "passport"));
  // Chưa có ảnh nên chưa biết loại giấy tờ: chuỗi 9 số không phân biệt được với CMND.
  assert.ok(ok("012345678901", null));
  assert.ok(ok("B1234567", null));
  assert.ok(!ok("123456789", null));
  assert.ok(ok("", null));
});

test("a guardian's document is only for runners under 14", () => {
  const { canUseGuardianDocument } = photo();
  const today = new Date(2026, 11, 31);
  assert.equal(canUseGuardianDocument("2013-01-01", today), true);
  assert.equal(canUseGuardianDocument("2012-12-31", today), false);
  assert.equal(canUseGuardianDocument("", today), false);
});

test("photos are redrawn as JPEG at most 2000px wide, and unreadable files get a clear message", async () => {
  const drawn = [];
  const canvas = {
    getContext: () => ({ fillRect() {}, drawImage: (...args) => drawn.push(args.slice(3)) }),
    toBlob: (done, type) => done(new Blob(["jpeg"], { type })),
  };
  const globals = {
    document: { createElement: () => canvas },
    createImageBitmap: async () => ({ width: 4000, height: 3000, close() {} }),
  };
  const result = await photo(globals).prepareIdentityPhoto(new Blob(["raw"]));
  assert.equal(result.type, "image/jpeg");
  assert.deepEqual([canvas.width, canvas.height], [2000, 1500]);
  assert.deepEqual(drawn, [[2000, 1500]]);

  const broken = photo({
    createImageBitmap: async () => { throw new Error("HEIC"); },
    URL: { createObjectURL: () => "blob:1", revokeObjectURL() {} },
    Image: class { decode() { return Promise.reject(new Error("HEIC")); } },
  });
  await assert.rejects(broken.prepareIdentityPhoto(new Blob(["raw"])), /JPG hoặc PNG/);
});

test("closing the photo dialog aborts the download and drops the photo from memory", async () => {
  const revoked = [];
  let cleanup;
  let effects = [];
  const states = [];
  let cursor = 0;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = initial;
      return [states[index], (next) => { states[index] = typeof next === "function" ? next(states[index]) : next; }];
    },
    useEffect: (effect) => effects.push(effect),
  };
  const passthrough = ({ children }) => children;
  const { default: Button } = load("src/components/runner/IdentityPhotoButton.tsx", {
    react, "react/jsx-runtime": jsxRuntime,
    "lucide-react": new Proxy({}, { get: () => () => null }),
    "@/components/ui/dialog": new Proxy({}, { get: () => passthrough }),
    "@/lib/utils": { cn: (...names) => names.join(" ") },
  }, { AbortController, URL: { createObjectURL: () => "blob:identity", revokeObjectURL: (url) => revoked.push(url) } });

  let signal;
  const props = { label: "Xem ảnh CCCD", title: "Ảnh CCCD", load: async (value) => { signal = value; return new Blob(["x"], { type: "image/jpeg" }); } };
  const nodes = (node) => !node || typeof node !== "object" ? [] : Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)];
  const loaded = (tree) => nodes(tree).find((node) => node.type?.name === "LoadedPhoto");
  assert.equal(loaded(Button(props)), undefined);

  states[0] = true;
  cursor = 0;
  const panel = loaded(Button(props));
  states.length = 0; cursor = 0; effects = [];
  panel.type(panel.props);
  cleanup = effects[0]();
  await new Promise(setImmediate);
  cursor = 0;
  assert.ok(nodes(panel.type(panel.props)).some((node) => node.type === "img" && node.props.src === "blob:identity"));
  cleanup();
  assert.equal(signal.aborted, true);
  assert.deepEqual(revoked, ["blob:identity"]);
});

test("missing profile fields are named in Vietnamese, CMND is never mentioned", () => {
  const labels = plain(completeness.missingProfileLabels(["phone", "idNumber", "identityPhoto"]));
  assert.deepEqual(labels, ["Số điện thoại", "Số CCCD hoặc hộ chiếu", "Ảnh CCCD hoặc hộ chiếu"]);
  assert.deepEqual(plain(completeness.missingProfileLabels(null)), []);
  assert.equal(completeness.isProfileIncompleteError({ response: { data: { code: "PROFILE_INCOMPLETE" } } }), true);
  assert.equal(completeness.isProfileIncompleteError(new Error("x")), false);
});

test("the profile page only returns to a path inside RaceDay", () => {
  const { internalPath, profileEditHref } = completeness;
  const from = "/events/abc/register?resume=1";
  assert.equal(internalPath(new URLSearchParams(profileEditHref(from).split("?")[1]).get("from")), from);
  for (const bad of [null, "", "https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "events/abc"])
    assert.equal(internalPath(bad), null, String(bad));
});

test("the check-in status line covers every kind of document", () => {
  const cccd = { hasIdentityPhoto: true, identityDocumentType: "cccd", identityQrRead: true, identityMismatches: [] };
  const line = (row) => { const { text, photoLabel } = identityCheck(row); return [text, photoLabel]; };
  assert.deepEqual(line(cccd), ["Thông tin khớp với ảnh CCCD", "Xem ảnh CCCD"]);
  assert.deepEqual(line({ ...cccd, identityMismatches: ["fullName"] }), ["Họ tên khác với ảnh CCCD", "Xem ảnh CCCD"]);
  assert.deepEqual(line({ ...cccd, identityMismatches: ["dateOfBirth", "idNumber"] }), ["Ngày sinh, số CCCD khác với ảnh CCCD", "Xem ảnh CCCD"]);
  assert.deepEqual(line({ ...cccd, identityQrRead: false }), ["Hãy xem ảnh CCCD để đối chiếu", "Xem ảnh CCCD"]);
  assert.deepEqual(line({ ...cccd, identityDocumentType: "passport", identityQrRead: false }), ["Hãy xem ảnh hộ chiếu để đối chiếu", "Xem ảnh hộ chiếu"]);
  assert.deepEqual(line({ ...cccd, isGuardianDocument: true, identityQrRead: false }),
    ["Ảnh là giấy tờ của người giám hộ, hãy đối chiếu với người đi cùng", "Xem ảnh CCCD"]);
  assert.deepEqual(line({ hasIdentityPhoto: false }), ["Chưa có ảnh giấy tờ, hãy xem giấy tờ thật", null]);
  assert.equal(identityCheck({ fromCache: true }).photoLabel, null);
});

test("birth date and gender read the same for both API spellings", () => {
  assert.equal(birthAndGender("2000-01-31", "Male"), "31/01/2000 · Nam");
  assert.equal(birthAndGender("2000-01-31", "Nữ".normalize("NFD")), "31/01/2000 · Nữ");
  assert.equal(birthAndGender(null, "Female"), "Nữ");
  assert.equal(birthAndGender(null, null), "");
});
